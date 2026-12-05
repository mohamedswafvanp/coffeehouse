export type PrinterKind = "KITCHEN" | "CASHIER";

export type PrinterDevice = {
  id: string;
  name: string;
};

type GattCharacteristic = {
  properties: {
    write: boolean;
    writeWithoutResponse: boolean;
  };
  writeValue(value: Uint8Array): Promise<void>;
  writeValueWithoutResponse(value: Uint8Array): Promise<void>;
};

type GattService = {
  uuid: string;
  getCharacteristics(): Promise<GattCharacteristic[]>;
};

type GattServer = {
  connected: boolean;
  connect(): Promise<GattServer>;
  disconnect(): void;
  getPrimaryServices(): Promise<GattService[]>;
  getPrimaryService(uuid: string): Promise<GattService>;
};

type BluetoothDevice = {
  id: string;
  name?: string | null;
  gatt?: GattServer;
};

type Bluetooth = {
  requestDevice(options: {
    acceptAllDevices?: boolean;
    filters?: { namePrefix?: string; services?: string[] }[];
    optionalServices?: string[];
  }): Promise<BluetoothDevice>;
  getDevices?(): Promise<BluetoothDevice[]>;
};

const STORAGE_PREFIX = "coffee.printer.";
const CHUNK_SIZE = 20;
const CHUNK_DELAY_MS = 12;

// Chrome on Android does not expose navigator.bluetooth.getDevices(), so keep
// the BluetoothDevice objects from this page session in memory. Printing keeps
// working until the page reloads; after a reload the user must re-pair.
const deviceCache = new Map<PrinterKind, BluetoothDevice>();

// Common BLE service UUIDs used by ESC/POS thermal printers. Web Bluetooth can
// only reach services that are declared up front, so include the usual suspects.
const PRINTER_SERVICES = [
  "0000ff00-0000-1000-8000-00805f9b34fb",
  "0000ff01-0000-1000-8000-00805f9b34fb",
  "0000ff02-0000-1000-8000-00805f9b34fb",
  "000018f0-0000-1000-8000-00805f9b34fb",
  "0000ffe0-0000-1000-8000-00805f9b34fb",
  "0000ffe1-0000-1000-8000-00805f9b34fb",
  "0000ffe5-0000-1000-8000-00805f9b34fb",
  "0000fff0-0000-1000-8000-00805f9b34fb",
  "0000ff80-0000-1000-8000-00805f9b34fb",
  "0000ff90-0000-1000-8000-00805f9b34fb",
  "0000ff10-0000-1000-8000-00805f9b34fb",
  "0000ff20-0000-1000-8000-00805f9b34fb",
  "0000ff30-0000-1000-8000-00805f9b34fb",
  "0000ae30-0000-1000-8000-00805f9b34fb",
  "0000fee7-0000-1000-8000-00805f9b34fb",
  "49535343-fe7d-4ae5-8fa9-9fafd205e455",
  "e7810a71-73ae-499d-8c15-faa9aef0c3f2",
  "6e400001-b5a3-f393-e0a9-e50e24dcca9e",
];

function storageKey(kind: PrinterKind) {
  return `${STORAGE_PREFIX}${kind}`;
}

function getBluetooth(): Bluetooth | null {
  if (typeof navigator === "undefined") return null;
  const bluetooth = (navigator as Navigator & { bluetooth?: Bluetooth }).bluetooth;
  return bluetooth ?? null;
}

export function isWebBluetoothSupported() {
  if (typeof window === "undefined") return false;
  return Boolean(window.isSecureContext) && getBluetooth() !== null;
}

export function getDevice(kind: PrinterKind): PrinterDevice | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(storageKey(kind));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PrinterDevice;
    return parsed?.id ? parsed : null;
  } catch {
    return null;
  }
}

export function setDevice(kind: PrinterKind, device: PrinterDevice | null) {
  if (typeof window === "undefined") return;
  if (!device) {
    window.localStorage.removeItem(storageKey(kind));
    deviceCache.delete(kind);
    return;
  }
  window.localStorage.setItem(storageKey(kind), JSON.stringify(device));
}

export async function pairPrinter(kind: PrinterKind): Promise<PrinterDevice> {
  const bluetooth = getBluetooth();
  if (!bluetooth) {
    throw new Error("Web Bluetooth is not available. Open this site in Chrome on Android over HTTPS.");
  }

  const device = await bluetooth.requestDevice({
    acceptAllDevices: true,
    optionalServices: PRINTER_SERVICES,
  });

  const descriptor: PrinterDevice = {
    id: device.id,
    name: device.name?.trim() || "Bluetooth printer",
  };

  try {
    const { server } = await connectWritable(device);
    server.disconnect();
  } catch {
    device.gatt?.disconnect();
    throw new Error(
      `"${descriptor.name}" does not look like an ESC/POS printer. Pick the printer in the chooser, not another Bluetooth device.`,
    );
  }

  setDevice(kind, descriptor);
  deviceCache.set(kind, device);
  return descriptor;
}

export async function printBase64(base64: string, kind: PrinterKind) {
  const stored = getDevice(kind);
  if (!stored) throw new Error(`No ${kind.toLowerCase()} printer paired on this device`);

  const bluetooth = getBluetooth();
  if (!bluetooth) {
    throw new Error("Web Bluetooth is not available. Open this site in Chrome on Android over HTTPS.");
  }

  const device = deviceCache.get(kind) ?? (await findRemembered(bluetooth, stored));
  deviceCache.set(kind, device);
  const { server, characteristic } = await connectWritable(device);

  try {
    await writeAll(characteristic, base64ToBytes(base64));
  } finally {
    server.disconnect();
  }
}

async function findRemembered(bluetooth: Bluetooth, stored: PrinterDevice): Promise<BluetoothDevice> {
  if (!bluetooth.getDevices) {
    throw new Error(
      `Chrome cannot reconnect to "${stored.name}" after a page reload. Open Settings → Bluetooth printer pairing and tap Re-pair.`,
    );
  }

  const devices = await bluetooth.getDevices();
  const device = devices.find((item) => item.id === stored.id);
  if (!device) {
    throw new Error(`Bluetooth printer "${stored.name}" is not available. Pair it again in Settings.`);
  }
  return device;
}

async function connectWritable(
  device: BluetoothDevice,
): Promise<{ server: GattServer; characteristic: GattCharacteristic }> {
  const gatt = device.gatt;
  if (!gatt) throw new Error("This Bluetooth device does not expose a printer channel");

  const server = gatt.connected ? gatt : await gatt.connect();
  const characteristic = await findWritable(server);

  if (!characteristic) {
    server.disconnect();
    throw new Error("No writable ESC/POS channel found on this Bluetooth device");
  }

  return { server, characteristic };
}

async function findWritable(server: GattServer): Promise<GattCharacteristic | null> {
  for (const uuid of PRINTER_SERVICES) {
    try {
      const service = await server.getPrimaryService(uuid);
      const characteristic = await writableIn(service);
      if (characteristic) return characteristic;
    } catch {
      // Service is not present on this printer; try the next candidate.
    }
  }

  let services: GattService[] = [];
  try {
    services = await server.getPrimaryServices();
  } catch {
    return null;
  }

  for (const service of services) {
    const characteristic = await writableIn(service);
    if (characteristic) return characteristic;
  }

  return null;
}

async function writableIn(service: GattService): Promise<GattCharacteristic | null> {
  let characteristics: GattCharacteristic[] = [];
  try {
    characteristics = await service.getCharacteristics();
  } catch {
    return null;
  }

  return (
    characteristics.find((item) => item.properties.writeWithoutResponse) ??
    characteristics.find((item) => item.properties.write) ??
    null
  );
}

async function writeAll(characteristic: GattCharacteristic, bytes: Uint8Array) {
  const withoutResponse = characteristic.properties.writeWithoutResponse;

  for (let offset = 0; offset < bytes.length; offset += CHUNK_SIZE) {
    const chunk = bytes.subarray(offset, offset + CHUNK_SIZE);
    if (withoutResponse) {
      await characteristic.writeValueWithoutResponse(chunk);
    } else {
      await characteristic.writeValue(chunk);
    }
    if (offset + CHUNK_SIZE < bytes.length) await delay(CHUNK_DELAY_MS);
  }
}

function base64ToBytes(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}

function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

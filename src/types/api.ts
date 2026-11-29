// Monitoring Types
export enum NozzleStatus {
  NotConfigured = 0,  // No hardware assigned
  Available = 1,      // L - Libre: nozzle at rest, ready
  Blocked = 2,        // B - Bloqueado: requires software authorization
  Fueling = 3,        // A - Abasteciendo: flow detected, totalizers active
  Ready = 4,          // P - Pronto: nozzle lifted, waiting authorization
  Waiting = 5,        // E - Espera: handshake or Identfid validation
  Failure = 6,        // F - Falla: ICOM communication error
  Busy = 7,           // # - Ocupado: another nozzle on same pump side is active
  Error = 8           // ! - Error genérico
}

export interface NozzleStatusDto {
  nozzleCode: string;  // "01", "02", etc.
  status: NozzleStatus;
  statusName: string;  // "Libre", "Bloqueado", etc.
}

export interface VisualizationDto {
  nozzleCode: string;
  currentCash: number;
  tagId: string | null;
  productName: string | null;
  status: NozzleStatus;
}

// Fueling Transaction Types
export interface FuelingTransactionDto {
  id: string;
  totalCash: number;
  totalLiters: number;
  unitPrice: number;
  duration: string;
  channel: string;
  transactionDate: string;
  registerNumber: number;
  openingTotalizer: number | null;
  closingTotalizer: number;
  integrityOk: boolean;
  checksumOk: boolean;
  nozzleCode: string | null;
  nozzleNumber: number | null;
  tankNumber: number | null;
  fuelCode: string | null;
  tag1: string | null;
  tag2: string | null;
  // Related entities
  productName: string | null;
  attendantName: string | null;
  attendantCode: string | null;
}

// API Response wrapper
export interface Result<T> {
  isSuccess: boolean;
  data?: T;
  error?: string;
}

// Auth Types
export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  expiry: string;
  role: string;
}

export interface LoginRequest {
  username: string;
  password: string;
}

// Attendant Types
export interface AttendantDto {
  id: string;
  code: string;
  fullName: string;
  identificationNumber: string | null;
  hireDate: string | null;
  tagId: string | null;
  protocolUserLevel: string | null;
  isActive: boolean;
  phone: string | null;
  email: string | null;
  notes: string | null;
  photoUrl: string | null;
  userId: string | null;
  createdAt: string;
  updatedAt: string | null;
}

export interface CreateAttendantRequest {
  code: string;
  fullName: string;
  identificationNumber?: string;
  hireDate?: string;
  tagId?: string;
  protocolUserLevel?: string;
  isActive: boolean;
  phone?: string;
  email?: string;
  notes?: string;
  userId?: string;
}

export interface UpdateAttendantRequest extends CreateAttendantRequest {
  id: string;
}

// Price Types
export interface ProductPriceDto {
  productId: string;
  productCode: string;
  productName: string;
  currentPrice: number;
  priceDecimals: number;
  isActive: boolean;
}

export interface PriceHistoryDto {
  id: string;
  productId: string;
  productName: string;
  oldPrice: number;
  newPrice: number;
  changedAt: string;
  changedBy: string;
  reason: string | null;
  notes: string | null;
}

export interface UpdatePriceRequest {
  newPrice: number;
  changedBy: string;
  reason?: string;
  notes?: string;
}

// Product Types
export interface ProductDto {
  id: string;
  code: string;
  /** Codigo con el que las ventas identifican el combustible (hex). */
  fuelCode: string | null;
  name: string;
  description: string | null;
  priceDecimals: number;
  currentPrice: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string | null;
}

export interface CreateProductRequest {
  code: string;
  /** Codigo con el que el concentrador identifica el combustible en las ventas (hex). */
  fuelCode: string | null;
  name: string;
  description?: string;
  priceDecimals: number;
  currentPrice: number;
  isActive: boolean;
}

export interface UpdateProductRequest extends CreateProductRequest {
  id: string;
}

// User Types (Sistema)
export type UserRole = 'Admin' | 'Operator' | 'ReadOnly';

// Mapeo de roles: el backend usa números, el frontend strings
export const UserRoleToNumber: Record<UserRole, number> = {
  Admin: 0,
  Operator: 1,
  ReadOnly: 2,
};

export const NumberToUserRole: Record<number, UserRole> = {
  0: 'Admin',
  1: 'Operator',
  2: 'ReadOnly',
};

export interface UserDto {
  id: string;
  username: string;
  fullName: string;
  role: UserRole;
  isActive: boolean;
}

export interface CreateUserRequest {
  username: string;
  password: string;
  fullName: string;
  role: number; // 0=Admin, 1=Operator, 2=ReadOnly
}

export interface UpdateUserRequest {
  id: string;
  fullName: string;
  role: number; // 0=Admin, 1=Operator, 2=ReadOnly
  isActive: boolean;
  newPassword?: string | null;
}

// Scheduled Price Change Types
export interface ScheduledPriceChangeDto {
  id: string;
  productId: string;
  productName: string;
  productCode: string;
  originalPrice: number;
  newPrice: number;
  scheduledAt: string;
  createdBy: string;
  reason: string | null;
  isExecuted: boolean;
  executedAt: string | null;
  isCancelled: boolean;
}

export interface CreateScheduledPriceRequest {
  productId: string;
  newPrice: number;
  scheduledAt: string; // ISO 8601
  createdBy: string;
  reason?: string;
}

// Machine Price Types (read directly from physical pumps)
export interface MachinePriceDto {
  nozzleCode: string;
  priceLevel0: number;
  priceLevel1: number;
  priceLevel2: number;
}

// Identifier Types (RFID Tags - IDENTFID DT214)
export enum IdentifierUserLevel {
  Vehicle = 0x1,
  WashingMachine = 0x2,
  Reserved = 0x3,
  Client1 = 0x4,
  Client2 = 0x5,
  Client3 = 0x6,
  Employee1 = 0x7,
  Employee2 = 0x8,
  Employee3 = 0x9,
  Employee4 = 0xA,
  Employee5 = 0xB,
  Employee6 = 0xC,
  Manager1 = 0xD,
  Manager2 = 0xE,
  FullControl = 0xF,
}

export const IdentifierUserLevelLabels: Record<IdentifierUserLevel, string> = {
  [IdentifierUserLevel.Vehicle]: 'Vehiculo',
  [IdentifierUserLevel.WashingMachine]: 'Lavadora',
  [IdentifierUserLevel.Reserved]: 'Reservado',
  [IdentifierUserLevel.Client1]: 'Cliente 1',
  [IdentifierUserLevel.Client2]: 'Cliente 2',
  [IdentifierUserLevel.Client3]: 'Cliente 3',
  [IdentifierUserLevel.Employee1]: 'Empleado 1',
  [IdentifierUserLevel.Employee2]: 'Empleado 2',
  [IdentifierUserLevel.Employee3]: 'Empleado 3',
  [IdentifierUserLevel.Employee4]: 'Empleado 4',
  [IdentifierUserLevel.Employee5]: 'Empleado 5',
  [IdentifierUserLevel.Employee6]: 'Empleado 6',
  [IdentifierUserLevel.Manager1]: 'Gerente 1',
  [IdentifierUserLevel.Manager2]: 'Gerente 2',
  [IdentifierUserLevel.FullControl]: 'Control Total',
};

export enum IdentifierPermissionLevel {
  Reserved = 0x1,
  ReleasePump = 0x2,
  RespectShift = 0x4,
  ReleasePumpAndShift = 0x6,
  ReleaseWashing = 0x8,
  ReleasePumpAndWashing = 0xA,
}

export const IdentifierPermissionLabels: Record<IdentifierPermissionLevel, string> = {
  [IdentifierPermissionLevel.Reserved]: 'Reservado',
  [IdentifierPermissionLevel.ReleasePump]: 'Liberar Bomba',
  [IdentifierPermissionLevel.RespectShift]: 'Respetar Turno',
  [IdentifierPermissionLevel.ReleasePumpAndShift]: 'Bomba + Turno',
  [IdentifierPermissionLevel.ReleaseWashing]: 'Liberar Lavadora',
  [IdentifierPermissionLevel.ReleasePumpAndWashing]: 'Bomba + Lavadora',
};

export interface IdentifierDto {
  tag: string;
  hasData: boolean;
}

export interface SaveTagRequest {
  tag: string;
  userLevel: number;
  permission: number;
  t1In?: string;
  t1Out?: string;
  t2In?: string;
  t2Out?: string;
}

export interface DeleteTagRequest {
  position: string;
  tag: string;
}

/**
 * Tarjeta grabada en la memoria del concentrador (busqueda 0F del DT214).
 * controlType: codigo de 2 hex. El DT214 documenta 27 (libera la bomba) y 04 (cliente, no libera);
 * la web del concentrador graba otros (2F, 72).
 */
export interface IdentifierRecordDto {
  position: number;
  tag: string;
  controlType: string;
}

// ── Pumps (surtidores / caras) ──────────────────────────────────

export interface PumpNozzleDto {
  id: string;
  code: string;
  nozzleNumber: number;
  productId: string;
  productName: string | null;
  tankId: string;
  isActive: boolean;
}

export interface PumpDto {
  id: string;
  name: string;
  pumpNumber: number;
  concentratorId: string;
  isActive: boolean;
  requiresIdentifier: boolean;
  nozzles: PumpNozzleDto[];
}

export interface ReapplyIdentifierResult {
  pumpNumber: number;
  enabled: boolean;
  success: boolean;
  error: string | null;
}

// ── Clock (reloj del concentrador) ──────────────────────────────

export interface ClockDto {
  rawString: string;
  parsed: string | null; // ISO datetime del concentrador, null si no se pudo parsear
}

// ── Setup (asistente de instalacion) ────────────────────────────

export interface SetupStatusDto {
  isConfigured: boolean;
  hasTransactions: boolean;
  concentrators: number;
  products: number;
  tanks: number;
  pumps: number;
  nozzles: number;
}

/** Una manguera tal como la reporta la tabla de bicos del concentrador. */
export interface DiscoveredNozzleDto {
  nozzleNumber: number;
  nozzleCode: string;
  channel: number;
  address: string;
  position: number;
  tankNumber: number;
  productCode: string;
}

/** Una cara deducida de agrupar canal + direccion. El concentrador no reporta surtidores. */
export interface DiscoveredPumpDto {
  channel: number;
  address: string;
  suggestedNumber: number;
  nozzleNumbers: number[];
}

export interface DiscoveredProductDto {
  productCode: string;
  /** El mismo codigo en la forma que usan las ventas (hex). */
  fuelCode: string | null;
  nozzleCount: number;
  tankNumbers: number[];
  /** Los 6 digitos crudos del precio, sin interpretar. */
  rawPrice: string | null;
  suggestedPrice: number | null;
}

export interface DiscoveredTankDto {
  tankNumber: number;
  productCode: string;
  nozzleCount: number;
}

export interface StationDiscoveryDto {
  nozzlesScanned: number;
  nozzlesFound: number;
  nozzles: DiscoveredNozzleDto[];
  pumps: DiscoveredPumpDto[];
  products: DiscoveredProductDto[];
  tanks: DiscoveredTankDto[];
}

export interface SetupProductInput {
  productCode: string;
  name: string;
  currentPrice: number;
  priceDecimals: number;
}

export interface SetupTankInput {
  tankNumber: number;
  name: string;
  capacityLiters: number;
}

export interface SetupPumpInput {
  channel: number;
  address: string;
  pumpNumber: number;
  name: string;
  requiresIdentifier: boolean;
}

export interface ApplyStationSetupRequest {
  concentratorName: string;
  products: SetupProductInput[];
  tanks: SetupTankInput[];
  pumps: SetupPumpInput[];
  nozzles: DiscoveredNozzleDto[];
}

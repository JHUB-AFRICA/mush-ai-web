import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import {
  getProductReviewStats,
  products as catalogue,
  type Product,
} from "@/lib/products";
import { hashPassword } from "./password";
import {
  DEFAULT_OUTGOING_TEMPLATES,
  mergeTemplatesWithDefaults,
} from "../message-templates";
import type {
  AdminOrder,
  AdminOrderItem,
  AdminProduct,
  AdminStore,
  AdminView,
} from "./types";

const DATA_DIR = path.join(process.cwd(), ".data");
const DATA_FILE = path.join(DATA_DIR, "admin-store.json");

const DEFAULT_ADMIN_EMAIL = "admin@smartmushroom.co.ke";
const DEFAULT_ADMIN_PASSWORD = "Smartmushroom123!";

function daysAgo(days: number, hour = 9, minute = 0): string {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() - days);
  date.setUTCHours(hour, minute, 0, 0);
  return date.toISOString();
}

function daysFromNow(days: number): string {
  return daysAgo(-days);
}

function line(
  productId: string,
  name: string,
  quantity: number,
  unitPrice: number,
): AdminOrderItem {
  return {
    productId,
    name,
    quantity,
    unitPrice,
    lineTotal: quantity * unitPrice,
  };
}

function buildSeed(): AdminStore {
  if (
    process.env.NODE_ENV === "production" &&
    (!process.env.ADMIN_EMAIL || !process.env.ADMIN_PASSWORD)
  ) {
    throw new Error(
      "ADMIN_EMAIL and ADMIN_PASSWORD must be set in production to seed the admin account",
    );
  }

  const stockByProduct: Record<string, number> = {
    "smart-pumice-grow-kit": 4,
    "button-grain-spawn": 86,
    "jambo101-oyster-spawn": 54,
    "mambo101-oyster-spawn": 31,
    "fresh-gourmet-button": 128,
    "organic-spent-compost": 42,
    "iot-sensor-kit": 7,
    "pasteurized-substrate": 63,
    "mushroom-wine": 18,
    "fresh-punnets": 96,
  };
  const salesByProduct: Record<string, number> = {
    "smart-pumice-grow-kit": 12,
    "button-grain-spawn": 184,
    "jambo101-oyster-spawn": 137,
    "mambo101-oyster-spawn": 96,
    "fresh-gourmet-button": 312,
    "organic-spent-compost": 76,
    "iot-sensor-kit": 29,
    "pasteurized-substrate": 145,
    "mushroom-wine": 64,
    "fresh-punnets": 208,
  };

  const seededProducts: AdminProduct[] = catalogue.map((product, index) => ({
    id: product.id,
    name: product.name,
    category: product.category,
    sku: `SM-${String(index + 1).padStart(3, "0")}`,
    unit: product.unit,
    price: product.price,
    stock: stockByProduct[product.id] ?? 20,
    status: product.id === "iot-sensor-kit" ? ("draft" as const) : ("active" as const),
    image: product.image,
    imageAlt: product.imageAlt,
    badge: product.badge,
    badgeTone: product.badgeTone,
    cta: product.cta,
    description: product.description,
    longDescription: product.longDescription,
    features: product.features,
    specs: product.specs,
    sales: salesByProduct[product.id] ?? 20,
    createdAt: daysAgo(120 - index * 6),
  }));

  const byId = new Map(seededProducts.map((product) => [product.id, product]));
  const makeItems = (entries: [string, number][]): AdminOrderItem[] =>
    entries.map(([id, quantity]) => {
      const product = byId.get(id)!;
      return line(id, product.name, quantity, product.price);
    });

  const rawOrders: Array<
    Omit<AdminOrder, "items" | "subtotal" | "total" | "updatedAt"> & {
      entries: [string, number][];
    }
  > = [
      {
        id: "ord-1001",
        reference: "SM-10421",
        customerName: "Wanjiku Njoroge",
        email: "wanjiku.njoroge@example.com",
        phone: "0712345678",
        status: "paid",
        pickupOption: "jkuat",
        county: "Kiambu",
        town: "Juja",
        address: "JKUAT Main Campus, Juja Innovation Farm",
        currency: "KES",
        paymentMethod: "mpesa",
        paymentReference: "RQG7X4K92M",
        createdAt: daysAgo(0, 8, 42),
        entries: [["button-grain-spawn", 4], ["pasteurized-substrate", 2]],
      },
      {
        id: "ord-1002",
        reference: "SM-10420",
        customerName: "Brian Otieno",
        email: "brian.otieno@example.com",
        phone: "0722987654",
        status: "pending",
        pickupOption: "delivery",
        county: "Nairobi",
        town: "Kilimani",
        address: "Yaya Centre, Ring Road Kilimani",
        currency: "KES",
        paymentMethod: null,
        paymentReference: null,
        createdAt: daysAgo(0, 7, 18),
        entries: [["fresh-gourmet-button", 6], ["fresh-punnets", 3]],
      },
      {
        id: "ord-1003",
        reference: "SM-10419",
        customerName: "Faith Mukami",
        email: "faith.mukami@example.com",
        phone: "0705123456",
        status: "paid",
        pickupOption: "jkuat",
        county: "Kiambu",
        town: "Juja",
        address: "JKUAT Main Campus, Juja Innovation Farm",
        currency: "KES",
        paymentMethod: "card",
        paymentReference: "CH-8829140",
        createdAt: daysAgo(1, 16, 5),
        entries: [["smart-pumice-grow-kit", 1]],
      },
      {
        id: "ord-1004",
        reference: "SM-10418",
        customerName: "Peter Kiprop",
        email: "peter.kiprop@example.com",
        phone: "0733456789",
        status: "paid",
        pickupOption: "delivery",
        county: "Nakuru",
        town: "Nakuru Town",
        address: "Section 58, Near Kenyatta Avenue",
        currency: "KES",
        paymentMethod: "mpesa",
        paymentReference: "SDF4K8L2QA",
        createdAt: daysAgo(1, 11, 33),
        entries: [["jambo101-oyster-spawn", 10], ["organic-spent-compost", 5]],
      },
      {
        id: "ord-1005",
        reference: "SM-10417",
        customerName: "Mercy Wambui",
        email: "mercy.wambui@example.com",
        phone: "0718765432",
        status: "failed",
        pickupOption: "delivery",
        county: "Murang'a",
        town: "Murang'a Town",
        address: "Mama Ngina Street",
        currency: "KES",
        paymentMethod: "mpesa",
        paymentReference: "FAILED-2291",
        createdAt: daysAgo(2, 14, 12),
        entries: [["iot-sensor-kit", 1]],
      },
      {
        id: "ord-1006",
        reference: "SM-10416",
        customerName: "Grace Wanjiru",
        email: "grace.wanjiru@example.com",
        phone: "0755987654",
        status: "paid",
        pickupOption: "jkuat",
        county: "Kiambu",
        town: "Juja",
        address: "JKUAT Main Campus, Juja Innovation Farm",
        currency: "KES",
        paymentMethod: "mpesa",
        paymentReference: "GHJ6M2P8WE",
        createdAt: daysAgo(2, 10, 40),
        entries: [["mambo101-oyster-spawn", 8], ["pasteurized-substrate", 4]],
      },
      {
        id: "ord-1007",
        reference: "SM-10415",
        customerName: "Samuel Maina",
        email: "samuel.maina@example.com",
        phone: "0721122334",
        status: "paid",
        pickupOption: "delivery",
        county: "Kiambu",
        town: "Thika",
        address: "Thika Town, Industrial Area",
        currency: "KES",
        paymentMethod: "card",
        paymentReference: "CH-6621087",
        createdAt: daysAgo(3, 15, 22),
        entries: [["button-grain-spawn", 12], ["organic-spent-compost", 6]],
      },
      {
        id: "ord-1008",
        reference: "SM-10414",
        customerName: "Ann Njeri",
        email: "ann.njeri@example.com",
        phone: "0799123456",
        status: "cancelled",
        pickupOption: "jkuat",
        county: "Kiambu",
        town: "Juja",
        address: "JKUAT Main Campus, Juja Innovation Farm",
        currency: "KES",
        paymentMethod: null,
        paymentReference: null,
        createdAt: daysAgo(4, 9, 15),
        entries: [["fresh-punnets", 5]],
      },
      {
        id: "ord-1009",
        reference: "SM-10413",
        customerName: "Daniel Mwangi",
        email: "daniel.mwangi@example.com",
        phone: "0711222333",
        status: "paid",
        pickupOption: "delivery",
        county: "Nairobi",
        town: "Westlands",
        address: "Sarit Centre, Westlands",
        currency: "KES",
        paymentMethod: "mpesa",
        paymentReference: "TYU9B3N5RQ",
        createdAt: daysAgo(5, 13, 48),
        entries: [["mushroom-wine", 6], ["fresh-gourmet-button", 4]],
      },
      {
        id: "ord-1010",
        reference: "SM-10412",
        customerName: "Esther Wairimu",
        email: "esther.wairimu@example.com",
        phone: "0733987654",
        status: "paid",
        pickupOption: "jkuat",
        county: "Kiambu",
        town: "Juja",
        address: "JKUAT Main Campus, Juja Innovation Farm",
        currency: "KES",
        paymentMethod: "mpesa",
        paymentReference: "ZXC5V7B1NM",
        createdAt: daysAgo(6, 12, 3),
        entries: [["pasteurized-substrate", 10], ["jambo101-oyster-spawn", 6]],
      },
      {
        id: "ord-1011",
        reference: "SM-10411",
        customerName: "Kevin Ochieng",
        email: "kevin.ochieng@example.com",
        phone: "0700111222",
        status: "paid",
        pickupOption: "delivery",
        county: "Kisumu",
        town: "Kisumu City",
        address: "Mega City, Kisumu",
        currency: "KES",
        paymentMethod: "card",
        paymentReference: "CH-1184520",
        createdAt: daysAgo(7, 17, 30),
        entries: [["iot-sensor-kit", 2]],
      },
      {
        id: "ord-1012",
        reference: "SM-10410",
        customerName: "Njeri Kamau",
        email: "njeri.kamau@example.com",
        phone: "0722333444",
        status: "pending",
        pickupOption: "jkuat",
        county: "Kiambu",
        town: "Juja",
        address: "JKUAT Main Campus, Juja Innovation Farm",
        currency: "KES",
        paymentMethod: null,
        paymentReference: null,
        createdAt: daysAgo(8, 10, 55),
        entries: [["fresh-gourmet-button", 12], ["fresh-punnets", 8]],
      },
    ];

  const orders: AdminOrder[] = rawOrders.map(({ entries, ...order }) => {
    const items = makeItems(entries);
    const subtotal = items.reduce((sum, item) => sum + item.lineTotal, 0);
    return {
      ...order,
      items,
      subtotal,
      total: subtotal,
      updatedAt: order.createdAt,
    };
  });

  return {
    version: 1,
    admin: {
      email: process.env.ADMIN_EMAIL ?? DEFAULT_ADMIN_EMAIL,
      passwordHash: hashPassword(
        process.env.ADMIN_PASSWORD ?? DEFAULT_ADMIN_PASSWORD,
      ),
    },
    orders,
    products: seededProducts,
    customers: [
      { id: "cus-001", name: "Wanjiku Njoroge", email: "wanjiku.njoroge@example.com", phone: "0712345678", location: "Juja, Kiambu", orders: 6, totalSpent: 412800, joinedAt: daysAgo(180) },
      { id: "cus-002", name: "Brian Otieno", email: "brian.otieno@example.com", phone: "0722987654", location: "Kilimani, Nairobi", orders: 3, totalSpent: 89400, joinedAt: daysAgo(96) },
      { id: "cus-003", name: "Faith Mukami", email: "faith.mukami@example.com", phone: "0705123456", location: "Juja, Kiambu", orders: 2, totalSpent: 726000, joinedAt: daysAgo(74) },
      { id: "cus-004", name: "Peter Kiprop", email: "peter.kiprop@example.com", phone: "0733456789", location: "Nakuru Town", orders: 5, totalSpent: 267500, joinedAt: daysAgo(210) },
      { id: "cus-005", name: "Mercy Wambui", email: "mercy.wambui@example.com", phone: "0718765432", location: "Murang'a", orders: 1, totalSpent: 42000, joinedAt: daysAgo(2) },
      { id: "cus-006", name: "Grace Wanjiru", email: "grace.wanjiru@example.com", phone: "0755987654", location: "Juja, Kiambu", orders: 8, totalSpent: 534200, joinedAt: daysAgo(240) },
      { id: "cus-007", name: "Samuel Maina", email: "samuel.maina@example.com", phone: "0721122334", location: "Thika, Kiambu", orders: 4, totalSpent: 316800, joinedAt: daysAgo(150) },
      { id: "cus-008", name: "Daniel Mwangi", email: "daniel.mwangi@example.com", phone: "0711222333", location: "Westlands, Nairobi", orders: 3, totalSpent: 147600, joinedAt: daysAgo(65) },
    ],
    messages: [
      { id: "msg-001", name: "Josephine Achieng", email: "josephine.achieng@example.com", subject: "Question about the Tier 1 grow kit", body: "Hello, I'd like to know whether the Smart Pumice Grow Kit ships fully assembled and what the expected first harvest is. I'm in Machakos and would prefer delivery if possible.", status: "unread", source: "customer_inquiry", context: "Product page: Smart Pumice Grow Kit", createdAt: daysAgo(0, 6, 25) },
      { id: "msg-002", name: "Ali Hassan", email: "ali.hassan@example.com", subject: "Wholesale pricing for mushrooms", body: "We run a restaurant in Nakuru and would like to order 40kg of fresh button mushrooms every week. Do you offer a wholesale rate?", status: "unread", source: "email", context: "Received via support@smartmushroom.co.ke", createdAt: daysAgo(1, 14, 10) },
      { id: "msg-003", name: "Cynthia Moraa", email: "cynthia.moraa@example.com", subject: "M-Pesa payment not reflecting", body: "I paid for order SM-10420 about 30 minutes ago but the dashboard still shows pending. The M-Pesa reference is QWE7R9T2YU. Kindly assist.", status: "read", source: "customer_inquiry", context: "Order #SM-10420 issue", createdAt: daysAgo(1, 9, 42) },
      { id: "msg-004", name: "Samuel Maina", email: "samuel.maina@example.com", subject: "Sensor kit calibration", body: "The humidity sensor on my kit is reading 8% higher than my handheld meter. Is there a calibration step I should follow?", status: "read", source: "contact_form", context: "Website Support Form", createdAt: daysAgo(3, 11, 18) },
      { id: "msg-005", name: "Rebecca Wekesa", email: "rebecca.wekesa@example.com", subject: "Partnership enquiry", body: "I represent a agri-tourism group in Kakamega and would love to arrange a farm visit and training session for our members.", status: "archived", source: "email", context: "Received via partnerships@smartmushroom.co.ke", createdAt: daysAgo(9, 15, 5) },
      { id: "msg-006", name: "Brian Otieno", email: "brian.otieno@example.com", subject: "Delivery date change", body: "Could my Kilimani delivery be moved to Friday afternoon instead of Thursday morning? Thank you.", status: "unread", source: "customer_inquiry", context: "Order delivery schedule", createdAt: daysAgo(0, 5, 50) },
    ],
    subscribers: [
      { id: "sub-001", email: "wanjiku.njoroge@example.com", status: "active", createdAt: daysAgo(180) },
      { id: "sub-002", email: "brian.otieno@example.com", status: "active", createdAt: daysAgo(96) },
      { id: "sub-003", email: "faith.mukami@example.com", status: "active", createdAt: daysAgo(74) },
      { id: "sub-004", email: "peter.kiprop@example.com", status: "active", createdAt: daysAgo(210) },
      { id: "sub-005", email: "mercy.wambui@example.com", status: "active", createdAt: daysAgo(2) },
      { id: "sub-006", email: "grace.wanjiru@example.com", status: "active", createdAt: daysAgo(240) },
      { id: "sub-007", email: "samuel.maina@example.com", status: "active", createdAt: daysAgo(150) },
      { id: "sub-008", email: "daniel.mwangi@example.com", status: "active", createdAt: daysAgo(65) },
      { id: "sub-009", email: "growers@jkuat.ac.ke", status: "active", createdAt: daysAgo(38) },
      { id: "sub-010", email: "info@greenbelt.co.ke", status: "active", createdAt: daysAgo(24) },
      { id: "sub-011", email: "old.subscriber@example.com", status: "unsubscribed", createdAt: daysAgo(300) },
      { id: "sub-012", email: "news@agrifoodafrica.org", status: "active", createdAt: daysFromNow(-12) },
    ],
    settings: {
      storeName: "SmartMushroom Shop",
      supportEmail: "support@smartmushroom.co.ke",
      currency: "KES",
      timezone: "Africa/Nairobi",
      lowStockThreshold: 10,
      orderNotifications: true,
      lowStockNotifications: true,
      newsletterDigest: false,
    },
    messageTemplates: structuredClone(DEFAULT_OUTGOING_TEMPLATES),
    outgoingLogs: [],
  };
}

async function seed(): Promise<AdminStore> {
  const store = buildSeed();
  await writeStore(store);
  return store;
}

async function writeStore(store: AdminStore): Promise<void> {
  await mkdir(DATA_DIR, { recursive: true });
  const tempFile = `${DATA_FILE}.${process.pid}.tmp`;
  await writeFile(tempFile, JSON.stringify(store, null, 2), "utf8");
  await rename(tempFile, DATA_FILE);
}

const catalogueById = new Map(catalogue.map((p) => [p.id, p]));

function hydrateProduct(raw: AdminProduct): AdminProduct {
  const base = catalogueById.get(raw.id);
  return {
    ...raw,
    unit: raw.unit ?? base?.unit ?? "Per Unit",
    cta: raw.cta ?? base?.cta ?? "Add to Cart",
    description:
      raw.description ??
      base?.description ??
      `${raw.name} — available from SmartMushroom Kenya.`,
    longDescription: raw.longDescription ?? base?.longDescription,
    features:
      Array.isArray(raw.features) && raw.features.length > 0
        ? raw.features
        : base?.features ?? [],
    specs: Array.isArray(raw.specs) ? raw.specs : base?.specs ?? [],
    image:
      raw.image && !raw.image.startsWith("/images/product/")
        ? raw.image
        : base?.image ?? "/images/shop/pumice-grow-kit.jpg",
    imageAlt: raw.imageAlt || base?.imageAlt || raw.name,
  };
}

export async function readStore(): Promise<AdminStore> {
  try {
    const raw = await readFile(DATA_FILE, "utf8");
    const parsed = JSON.parse(raw) as AdminStore;
    if (parsed.version !== 1 || !parsed.admin || !Array.isArray(parsed.orders)) {
      return seed();
    }
    parsed.products = (parsed.products ?? []).map(hydrateProduct);
    parsed.invitedAdmins = Array.isArray(parsed.invitedAdmins)
      ? parsed.invitedAdmins
      : [];
    parsed.newsletters = Array.isArray(parsed.newsletters)
      ? parsed.newsletters
      : [];
    parsed.messageTemplates = mergeTemplatesWithDefaults(parsed.messageTemplates);
    parsed.outgoingLogs = Array.isArray(parsed.outgoingLogs)
      ? parsed.outgoingLogs
      : [];
    return parsed;
  } catch {
    return seed();
  }
}

function toStorefrontProduct(item: AdminProduct): Product {
  const stats = getProductReviewStats(item.id);
  return {
    id: item.id,
    name: item.name,
    category: item.category,
    badge: item.badge || "Featured",
    badgeTone: item.badgeTone === "ember" ? "ember" : "forest",
    rating: stats.rating,
    reviews: stats.reviews,
    description: item.description,
    longDescription: item.longDescription,
    features: item.features ?? [],
    specs: item.specs,
    unit: item.unit || "Per Unit",
    price: item.price,
    stock: typeof item.stock === "number" ? item.stock : undefined,
    cta: item.cta || "Add to Cart",
    image: item.image || "/images/shop/pumice-grow-kit.jpg",
    imageAlt: item.imageAlt || item.name,
  };
}

export async function getStorefrontProducts(): Promise<Product[]> {
  const store = await readStore();
  return store.products
    .filter((product) => product.status === "active")
    .map(toStorefrontProduct);
}

export async function getStorefrontProductById(
  id: string,
): Promise<Product | undefined> {
  const store = await readStore();
  const match = store.products.find(
    (product) => product.id === id && product.status === "active",
  );
  return match ? toStorefrontProduct(match) : undefined;
}

export async function getStorefrontRelatedProducts(
  product: Product,
  limit = 3,
): Promise<Product[]> {
  const all = await getStorefrontProducts();
  const sameCategory = all.filter(
    (p) => p.category === product.category && p.id !== product.id,
  );
  const others = all.filter(
    (p) => p.category !== product.category && p.id !== product.id,
  );
  return [...sameCategory, ...others].slice(0, limit);
}

let queue: Promise<unknown> = Promise.resolve();

/** Serialise read-modify-write cycles so concurrent admin actions don't clobber each other. */
export function mutateStore<T>(mutator: (store: AdminStore) => T | Promise<T>): Promise<T> {
  const run = queue.then(async () => {
    const store = await readStore();
    const result = await mutator(store);
    await writeStore(store);
    return result;
  });
  queue = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

export async function getAdminView(): Promise<AdminView> {
  const store = await readStore();
  const {
    admin,
    invitedAdmins = [],
    newsletters = [],
    messageTemplates,
    outgoingLogs = [],
    ...rest
  } = store;
  return {
    ...rest,
    admin: { email: admin.email },
    invitedAdmins: invitedAdmins.map(({ passwordHash: _hash, ...safe }) => safe),
    newsletters,
    messageTemplates: mergeTemplatesWithDefaults(messageTemplates),
    outgoingLogs,
  };
}

export async function recordOrderInStore(order: AdminOrder): Promise<void> {
  await mutateStore((store) => {
    store.orders.unshift(order);
  });
}


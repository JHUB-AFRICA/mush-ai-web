export type OrderStatus = "pending" | "paid" | "failed" | "cancelled";
export type OrderFulfilmentStatus = "not_picked_up" | "picked_up";
export type ProductStatus = "active" | "draft";
export type MessageStatus = "unread" | "read" | "archived";
export type SubscriberStatus = "active" | "unsubscribed";

export type AdminOrderItem = {
  productId: string;
  name: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
};

export type AdminOrder = {
  id: string;
  reference: string;
  customerName: string;
  email: string;
  phone: string;
  status: OrderStatus;
  fulfilmentStatus?: OrderFulfilmentStatus;
  pickedUpAt?: string | null;
  pickupOption: "jkuat" | "delivery";
  county: string;
  town: string;
  address: string;
  items: AdminOrderItem[];
  subtotal: number;
  total: number;
  currency: string;
  paymentMethod: "mpesa" | "card" | null;
  paymentReference: string | null;
  checkoutRequestId?: string | null;
  mpesaReceiptNumber?: string | null;
  paidAt?: string | null;
  confirmationSentAt?: string | null;
  createdAt: string;
  updatedAt: string;
};

export type AdminProductSpec = {
  label: string;
  value: string;
};

export type AdminProduct = {
  id: string;
  name: string;
  category: string;
  sku: string;
  unit: string;
  price: number;
  stock: number;
  status: ProductStatus;
  image: string;
  imageAlt: string;
  badge: string;
  badgeTone: "forest" | "ember";
  cta: "Order Unit" | "Add to Cart" | "Book Seat";
  description: string;
  longDescription?: string;
  features: string[];
  specs?: AdminProductSpec[];
  sales: number;
  createdAt: string;
  updatedAt?: string;
};

export type AdminCustomer = {
  id: string;
  name: string;
  email: string;
  phone: string;
  location: string;
  orders: number;
  totalSpent: number;
  joinedAt: string;
};

export type MessageReply = {
  id: string;
  sender: string;
  body: string;
  sentAt: string;
};

export type AdminMessage = {
  id: string;
  name: string;
  email: string;
  subject: string;
  body: string;
  status: MessageStatus;
  source?: "contact_form" | "email" | "customer_inquiry";
  context?: string;
  replies?: MessageReply[];
  createdAt: string;
};

export type AdminSubscriber = {
  id: string;
  email: string;
  status: SubscriberStatus;
  createdAt: string;
};

export type AdminNewsletterCampaign = {
  id: string;
  status?: "draft" | "sent";
  subject: string;
  previewText?: string;
  body?: string;
  htmlContent?: string;
  ctaLabel?: string;
  ctaUrl?: string;
  audience?: "active" | "selected" | "test";
  selectedRecipientIds?: string[];
  source: "composed" | "uploaded";
  fileName?: string;
  recipientCount: number;
  deliveredCount: number;
  failedCount: number;
  deliveryMode: "live" | "logged" | "test" | "draft";
  sentBy: string;
  sentAt: string;
  updatedAt?: string;
};

export type AdminSettings = {
  storeName: string;
  supportEmail: string;
  currency: string;
  timezone: string;
  lowStockThreshold: number;
  orderNotifications: boolean;
  lowStockNotifications: boolean;
  newsletterDigest: boolean;
};

export type AdminRole = "owner" | "invited";

export type AdminCredentials = {
  email: string;
  passwordHash: string;
};

export type InvitedAdmin = {
  id: string;
  email: string;
  name?: string;
  passwordHash: string;
  role: "invited";
  invitedBy: string;
  invitedAt: string;
};

export type InvitedAdminSummary = Omit<InvitedAdmin, "passwordHash">;

export type AdminStore = {
  version: 1;
  admin: AdminCredentials;
  invitedAdmins?: InvitedAdmin[];
  orders: AdminOrder[];
  products: AdminProduct[];
  customers: AdminCustomer[];
  messages: AdminMessage[];
  subscribers: AdminSubscriber[];
  newsletters?: AdminNewsletterCampaign[];
  settings: AdminSettings;
};

export type AdminView = Omit<AdminStore, "admin" | "invitedAdmins" | "newsletters"> & {
  admin: { email: string };
  invitedAdmins: InvitedAdminSummary[];
  newsletters: AdminNewsletterCampaign[];
};

export type AdminNotification = {
  id: string;
  targetId: string;
  category: "order" | "message" | "stock" | "cart";
  title: string;
  description: string;
  href: string;
  timestamp: string;
  meta?: {
    stock?: number;
    reference?: string;
  };
};

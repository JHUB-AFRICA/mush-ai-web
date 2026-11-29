# SmartMushroom Web Platform

SmartMushroom is a Next.js 16 web application for JKUAT's SmartMushroom initiative - revolutionizing indoor mushroom agriculture with pumice-based structures, IoT monitoring, and AI-driven climate control. The platform enables farmers to purchase grow kits, spawn, and access training services while supporting a closed-loop value chain.

## Table of Contents

- [Project Overview](#project-overview)
- [Tech Stack](#tech-stack)
- [Architecture](#architecture)
- [Backend API](#backend-api)
- [Admin Dashboard](#admin-dashboard)
- [Getting Started](#getting-started)
- [Project Structure](#project-structure)

## Project Overview

SmartMushroom addresses the challenges of traditional mushroom farming (high energy costs, strict climate requirements, 95% failure rate) through:

- **Pumice Structures**: Passive cooling reducing energy dependency
- **IoT Monitoring**: Real-time temperature, humidity, and CO₂ tracking
- **JKUAT Strains**: Proprietary JAMBO101 and MAMBO101 oyster mushroom strains
- **Closed-Loop System**: Spent substrate returned as organic fertilizer
- **Value-Add Products**: Dried mushrooms, mushroom crisp, and Myco-Vino mushroom wine

## Tech Stack

| Technology                                    | Version | Purpose                         |
| --------------------------------------------- | ------- | ------------------------------- |
| [Next.js](https://nextjs.org/)                | 16.4.2  | React framework with App Router |
| [React](https://react.dev/)                   | 19.3.0  | UI library                      |
| [TypeScript](https://www.typescriptlang.org/) | ^5      | Type safety                     |
| [Tailwind CSS](https://tailwindcss.com/)      | ^4.3.3  | Styling                         |
| [Framer Motion](https://motion.dev/)          | ^14.6.0 | Animations                      |
| [Lucide React](https://lucide.dev/)           | ^1.55.0 | Icons                           |
| [Bun](https://bun.sh/)                        | 1.4.2   | Package manager/runtime         |
| [PostgreSQL](https://www.postgresql.org/)    | 18      | Primary database (`pg`)         |

## Architecture

```mermaid
graph TB
    subgraph "Client Layer"
        A[Next.js App Router] --> B[React Components]
        B --> C[Cart Context]
    end

    subgraph "Pages/Routes"
        E[Home] --> F[Shop]
        F --> G[Cart]
        G --> H[Checkout]
        H --> I[Payment]
        F --> J[Product Detail]
    end

    subgraph "Current State"
        K[Client-side State] --> L[localStorage - Cart]
    end

    subgraph "Backend (PostgreSQL)"
        N[API Routes] --> P[Payment Records]
        N --> Q[Order Management]
        N --> R[Product Inventory]
        N --> S[Reviews / Newsletter / Contact]
    end

    A --> E
    C --> L
    I -.-> N
```

## Backend API

All data is persisted to PostgreSQL. Route handlers live under `app/api/` and
share a connection pool plus helpers in `lib/`.

| Method | Route                                | Purpose                                          |
| ------ | ------------------------------------ | ------------------------------------------------ |
| `POST` | `/api/newsletter`                    | Subscribe an email (idempotent)                  |
| `POST` | `/api/contact`                       | Store a contact-form message                     |
| `GET`  | `/api/products`                      | Catalogue, optional `?category=` filter          |
| `GET`  | `/api/products/[productId]`          | Single product                                   |
| `GET`  | `/api/products/[productId]/reviews`  | Reviews for a product, newest first              |
| `POST` | `/api/products/[productId]/reviews`  | Submit a review                                  |
| `POST` | `/api/orders`                        | Create an order (prices read server-side)        |
| `GET`  | `/api/orders?id=`                    | Look up an order                                 |
| `POST` | `/api/payments`                      | Record a payment and mark the order `paid`       |
| `GET`  | `/api/payments?id=`                  | Look up a payment                                |

Order prices are always computed from the `products` table inside a
transaction, so a tampered client payload cannot change what is charged.
Payment gateways (Safaricom Daraja, Paystack/Flutterwave) are not wired up yet;
`POST /api/payments` records payments in simulation mode and the order flips to
`paid`. Swap the simulation block for a real gateway call when credentials are
available.

### Database setup

```bash
# 1. Point at your Postgres instance
cp .env.example .env.local   # then edit DATABASE_URL

# 2. Create the schema, then seed from lib/products.ts
bun run db:migrate
bun run db:seed
```

Tables created: `users`, `newsletter_subscribers`, `contact_messages`,
`products`, `reviews`, `orders`, `order_items`, `payments`.

| File                | Purpose                                             |
| ------------------- | --------------------------------------------------- |
| `lib/db/schema.sql` | Schema, constraints and triggers                    |
| `lib/db/index.ts`   | Shared `Pool`, `query`, `queryOne`, `withTransaction`|
| `lib/db/mappers.ts` | Postgres rows → frontend `Product` / `ReviewItem`    |
| `lib/api.ts`        | JSON helpers, validation, `ApiError`                |

## Admin Dashboard

The ecommerce admin console lives at [`/admin`](http://localhost:3000/admin). It
uses its own root layout inside `app/(admin)/`, so the public storefront header,
footer and cart provider are not rendered in the console. Public pages live in
`app/(site)/` and keep their original URLs.

### Signing in

There is exactly one administrator account. On first run the local demo store
is seeded from these environment variables (or sensible local defaults):

```bash
ADMIN_EMAIL=admin@smartmushroom.co.ke
ADMIN_PASSWORD=SmartMushroom2026!
ADMIN_SESSION_SECRET=replace-with-a-long-random-string
```

The password is hashed with scrypt. A signed, HttpOnly session cookie keeps the
admin signed in for seven days. In production, always set a strong
`ADMIN_SESSION_SECRET`; the app refuses to start without it when
`NODE_ENV=production`.

### What you can manage

| Page | Capabilities |
| ---- | ------------ |
| Overview | Revenue, pending orders, low stock, weekly sales, recent orders, top products |
| Orders | Search/filter, inspect line items and shipping details, update payment status |
| Products | Search/filter, update price, stock and store visibility |
| Customers | Search/sort, lifetime value and recent order history |
| Messages | Inbox with unread/read/archived filters, reply by email, archive or delete |
| Newsletter | Subscriber list, status changes, removal and CSV export |
| Settings | Store profile, alert thresholds, notification preferences and admin credentials |

### Demo data store

This first admin phase uses a file-backed demo store so the console works
locally without PostgreSQL. It is created automatically at
`.data/admin-store.json` (ignored by Git) and is seeded from `lib/products.ts`
plus realistic sample orders, customers, messages and subscribers. Mutations go
through authenticated route handlers under `/api/admin/*`.

When database wiring is introduced in a later phase, the admin views can be
switched from `lib/admin/store.ts` to live Postgres queries without changing the
UI structure. Telemetry/IoT device monitoring is intentionally not part of this
phase.

## Getting Started

### Prerequisites

- [Bun](https://bun.sh/) v1.4.2 or higher
- Node.js 18+ (if not using Bun)

### Installation

```bash
# Clone the repository
git clone <repository-url>
cd mush-ai

# Install dependencies
bun install

# Run development server
bun dev
```

Open [http://localhost:3000](http://localhost:3000) to view the application.

### Build

```bash
bun run build
bun start
```

## Project Structure

```mermaid
graph TD
    A[mush-ai/] --> B[app/]
    A --> C[components/]
    A --> D[lib/]
    A --> E[public/]

    B --> B1[page.tsx - Home]
    B --> B2[shop/]
    B --> B3[cart/]
    B --> B4[checkout/]
    B --> B5[payment/]
    B --> B6[about/]
    B --> B7[contact/]

    C --> C1[shop/]
    C --> C2[layout/]
    C --> C3[home/]
    C --> C4[about/]
    C --> C5[contact/]
    C --> C6[ui/]

    C1 --> C1a[cart/]
    C1 --> C1b[product/]
    C1 --> C1c[checkout/]
    C1 --> C1d[payment/]
    C1 --> C1e[reviews/]
    C1 --> C1f[navigation/]

    D --> D1[products.ts]
    D --> D2[content.ts]
    D --> D3[format.ts]
    D --> D4[site.ts]
```

### Directory Breakdown

| Directory            | Purpose                                                               |
| -------------------- | --------------------------------------------------------------------- |
| `app/`               | Next.js App Router pages and layouts                                  |
| `components/shop/`   | All e-commerce related components (cart, checkout, payment, products) |
| `components/layout/` | Header, Footer, navigation                                            |
| `components/admin/`  | Admin shell, login form and dashboard views                           |
| `components/home/`   | Homepage sections                                                     |
| `lib/`               | Utilities, product data, content                                      |
| `public/images/`     | Static assets organized by section                                    |

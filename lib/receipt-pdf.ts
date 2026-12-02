import { readFile } from "node:fs/promises";
import path from "node:path";
import { PDFDocument, StandardFonts, rgb, degrees, type PDFFont } from "pdf-lib";
import { formatKsh } from "@/lib/format";
import type { AdminOrder } from "@/lib/admin/types";

function formatEatTimestamp(iso: string): string {
  try {
    return new Intl.DateTimeFormat("en-KE", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "Africa/Nairobi",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

/**
 * PDF WinAnsi standard fonts don't support some unicode characters (like em-dash or middle dot variations),
 * so normalize safely for crisp PDF rendering.
 */
function safePdfText(value: string): string {
  return value
    .replace(/\u2014/g, "-")
    .replace(/\u2013/g, "-")
    .replace(/\u2022/g, "·")
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, " ");
}

function wrapText(
  text: string,
  font: PDFFont,
  size: number,
  maxWidth: number,
): string[] {
  const clean = safePdfText(text);
  const words = clean.split(/\s+/).filter(Boolean);
  if (words.length === 0) return [""];

  const lines: string[] = [];
  let current = words[0];

  for (let i = 1; i < words.length; i++) {
    const candidate = `${current} ${words[i]}`;
    if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
    }
  }
  lines.push(current);
  return lines;
}

async function readPublicPng(relPath: string): Promise<Uint8Array | null> {
  try {
    const full = path.join(process.cwd(), "public", relPath);
    const buf = await readFile(full);
    return new Uint8Array(buf);
  } catch {
    return null;
  }
}

/**
 * Generates a print-ready PDF receipt matching the on-screen SmartMushroom ReceiptView:
 * - Warm ivory paper with subtle tiled circles pattern
 * - SmartMushroom logo & letterhead, order number, and bordered PAID stamp
 * - Customer & M-Pesa transaction details
 * - Itemized ledger, subtotal, and Total Paid
 * - Footer confirmation line + embedded JKUAT & JHUB Africa logos
 */
export async function generateReceiptPdf(order: AdminOrder): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();

  // Compute dynamic height so long orders never clip
  const extraItemsHeight = Math.max(0, order.items.length - 2) * 30;
  const pageWidth = 595.28; // A4 width in points
  const pageHeight = Math.max(660, 620 + extraItemsHeight);

  const page = pdfDoc.addPage([pageWidth, pageHeight]);

  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const fontMono = await pdfDoc.embedFont(StandardFonts.CourierBold);

  // Palette tokens matching SmartMushroom theme
  const colBg = rgb(1, 0.992, 0.984); // #fffdfb
  const colOuter = rgb(1, 0.973, 0.965); // #fff8f6
  const colPrimary = rgb(0.02, 0.176, 0.086); // #052d16
  const colSecondary = rgb(0.635, 0.247, 0); // #a23f00
  const colText = rgb(0.137, 0.098, 0.086); // #231916
  const colMuted = rgb(0.32, 0.35, 0.32); // #424842
  const colOutline = rgb(0.45, 0.475, 0.443); // #727971
  const colBorder = rgb(0.84, 0.82, 0.8);

  // Outer warm cream page backdrop
  page.drawRectangle({
    x: 0,
    y: 0,
    width: pageWidth,
    height: pageHeight,
    color: colOuter,
  });

  // Main receipt sheet card
  const margin = 32;
  const cardX = margin;
  const cardY = margin;
  const cardW = pageWidth - margin * 2;
  const cardH = pageHeight - margin * 2;

  page.drawRectangle({
    x: cardX,
    y: cardY,
    width: cardW,
    height: cardH,
    color: colBg,
    borderColor: colBorder,
    borderWidth: 1,
  });

  // Subtle concentric circles background pattern across the receipt card
  const step = 52;
  for (let cx = cardX + 26; cx < cardX + cardW - 12; cx += step) {
    for (let cy = cardY + 26; cy < cardY + cardH - 12; cy += step) {
      page.drawCircle({
        x: cx,
        y: cy,
        size: 13,
        borderColor: colPrimary,
        borderOpacity: 0.045,
        borderWidth: 0.8,
      });
      page.drawCircle({
        x: cx,
        y: cy,
        size: 3.5,
        color: colPrimary,
        opacity: 0.04,
      });
    }
  }

  const contentX = cardX + 34;
  const contentRight = cardX + cardW - 34;
  const contentW = contentRight - contentX;
  let y = cardY + cardH - 38;

  // --- 1. LETTERHEAD ---
  const logoBytes = await readPublicPng("smartmushroom_logo.png");
  let titleOffsetX = contentX;

  if (logoBytes) {
    const logoImg = await pdfDoc.embedPng(logoBytes);
    const logoDims = logoImg.scaleToFit(42, 42);
    page.drawImage(logoImg, {
      x: contentX,
      y: y - logoDims.height + 10,
      width: logoDims.width,
      height: logoDims.height,
    });
    titleOffsetX = contentX + logoDims.width + 12;
  }

  // Left: Brand Name + Address
  page.drawText("SmartMushroom Ltd.", {
    x: titleOffsetX,
    y: y - 4,
    size: 17,
    font: fontBold,
    color: colPrimary,
  });
  page.drawText("Juja, Kiambu County, Kenya", {
    x: titleOffsetX,
    y: y - 20,
    size: 9.5,
    font: fontRegular,
    color: colMuted,
  });
  page.drawText(safePdfText("0116900601 · smartmushroom@jhubafrica.com"), {
    x: titleOffsetX,
    y: y - 33,
    size: 9.5,
    font: fontRegular,
    color: colMuted,
  });

  // Right: PAYMENT RECEIPT + Order Reference + PAID Stamp
  const labelHeader = "PAYMENT RECEIPT";
  const labelW = fontBold.widthOfTextAtSize(labelHeader, 9);
  page.drawText(labelHeader, {
    x: contentRight - labelW,
    y: y,
    size: 9,
    font: fontBold,
    color: colOutline,
  });

  const refText = safePdfText(order.reference);
  const refW = fontMono.widthOfTextAtSize(refText, 13);
  page.drawText(refText, {
    x: contentRight - refW,
    y: y - 16,
    size: 13,
    font: fontMono,
    color: colText,
  });

  const isPaid = order.status === "paid";
  const stampText = isPaid ? "PAID" : order.status.toUpperCase();
  const stampColor = isPaid ? colPrimary : colSecondary;
  const stampTextW = fontBold.widthOfTextAtSize(stampText, 9);
  const stampW = stampTextW + 22;
  const stampH = 20;
  const stampX = contentRight - stampW;
  const stampY = y - 44;

  page.drawRectangle({
    x: stampX,
    y: stampY,
    width: stampW,
    height: stampH,
    borderColor: stampColor,
    borderWidth: 1.5,
    rotate: degrees(-2),
  });
  page.drawText(stampText, {
    x: stampX + 11,
    y: stampY + 6.5,
    size: 9,
    font: fontBold,
    color: stampColor,
    rotate: degrees(-2),
  });

  // Divider below letterhead
  y -= 58;
  page.drawLine({
    start: { x: contentX, y },
    end: { x: contentRight, y },
    thickness: 1.4,
    color: colPrimary,
    opacity: 0.2,
  });

  // --- 2. CUSTOMER & TRANSACTION METADATA ---
  y -= 24;
  const metaTopY = y;

  // Left Column: Received From
  page.drawText("RECEIVED FROM", {
    x: contentX,
    y,
    size: 8.5,
    font: fontBold,
    color: colOutline,
  });
  y -= 17;
  page.drawText(safePdfText(order.customerName), {
    x: contentX,
    y,
    size: 12.5,
    font: fontBold,
    color: colText,
  });
  y -= 15;
  const contactLine = [order.phone, order.email].filter(Boolean).join(" · ");
  page.drawText(safePdfText(contactLine), {
    x: contentX,
    y,
    size: 9.5,
    font: fontRegular,
    color: colMuted,
  });
  y -= 16;

  const fulfilmentPrefix = order.pickupOption === "jkuat" ? "Pickup: " : "Delivery: ";
  const fulfilmentAddress =
    order.pickupOption === "jkuat"
      ? "JKUAT Main Campus, Juja Innovation Farm (Pickup)"
      : [order.address, order.town, order.county].filter(Boolean).join(", ");
  const addressLines = wrapText(
    `${fulfilmentPrefix}${fulfilmentAddress}`,
    fontRegular,
    9.5,
    contentW * 0.5,
  );
  for (const line of addressLines) {
    page.drawText(line, {
      x: contentX,
      y,
      size: 9.5,
      font: fontRegular,
      color: colMuted,
    });
    y -= 13;
  }

  // Right Column: M-Pesa Metadata
  const txCode = safePdfText(
    order.mpesaReceiptNumber ||
      order.paymentReference ||
      order.checkoutRequestId ||
      "Pending",
  );
  const paidTime = safePdfText(
    formatEatTimestamp(order.paidAt || order.updatedAt || order.createdAt),
  );

  let ry = metaTopY;
  const drawRightPair = (label: string, val: string, valFont: PDFFont, valSize: number, valColor = colText) => {
    const valW = valFont.widthOfTextAtSize(val, valSize);
    const lblText = `${label}  `;
    const lblW = fontRegular.widthOfTextAtSize(lblText, 9.5);

    // If long code (like ws_CO_...), put label above value cleanly
    if (lblW + valW > contentW * 0.48) {
      const pureLblW = fontRegular.widthOfTextAtSize(label, 9);
      page.drawText(label, {
        x: contentRight - pureLblW,
        y: ry,
        size: 9,
        font: fontRegular,
        color: colOutline,
      });
      ry -= 14;
      page.drawText(val, {
        x: contentRight - valW,
        y: ry,
        size: valSize,
        font: valFont,
        color: valColor,
      });
      ry -= 18;
    } else {
      page.drawText(lblText, {
        x: contentRight - valW - lblW,
        y: ry,
        size: 9.5,
        font: fontRegular,
        color: colOutline,
      });
      page.drawText(val, {
        x: contentRight - valW,
        y: ry,
        size: valSize,
        font: valFont,
        color: valColor,
      });
      ry -= 18;
    }
  };

  drawRightPair("M-Pesa Code:", txCode, fontMono, 10, colPrimary);
  drawRightPair("Date & Time:", paidTime, fontBold, 9.5, colText);
  drawRightPair("Method:", "M-Pesa", fontBold, 9.5, colText);

  y = Math.min(y, ry) - 10;

  // Dashed divider
  page.drawLine({
    start: { x: contentX, y },
    end: { x: contentRight, y },
    thickness: 0.8,
    color: colBorder,
    dashArray: [3, 3],
  });

  // --- 3. ITEMIZED TABLE ---
  y -= 26;
  const colItemX = contentX;
  const colQtyX = contentX + contentW * 0.56;
  const colRateRight = contentX + contentW * 0.78;
  const colAmtRight = contentRight;

  page.drawText("ITEM", { x: colItemX, y, size: 8.5, font: fontBold, color: colOutline });
  page.drawText("QTY", { x: colQtyX, y, size: 8.5, font: fontBold, color: colOutline });
  const rateHdrW = fontBold.widthOfTextAtSize("RATE", 8.5);
  page.drawText("RATE", { x: colRateRight - rateHdrW, y, size: 8.5, font: fontBold, color: colOutline });
  const amtHdrW = fontBold.widthOfTextAtSize("AMOUNT", 8.5);
  page.drawText("AMOUNT", { x: colAmtRight - amtHdrW, y, size: 8.5, font: fontBold, color: colOutline });

  y -= 10;
  page.drawLine({
    start: { x: contentX, y },
    end: { x: contentRight, y },
    thickness: 0.9,
    color: colText,
    opacity: 0.16,
  });

  y -= 18;
  for (const item of order.items) {
    const nameLines = wrapText(item.name, fontBold, 10.5, contentW * 0.5);
    const qtyStr = String(item.quantity);
    const rateStr = safePdfText(formatKsh(item.unitPrice));
    const amtStr = safePdfText(formatKsh(item.lineTotal));

    const firstY = y;
    for (const ln of nameLines) {
      page.drawText(ln, {
        x: colItemX,
        y,
        size: 10.5,
        font: fontBold,
        color: colText,
      });
      y -= 14;
    }

    page.drawText(qtyStr, {
      x: colQtyX + 6,
      y: firstY,
      size: 10.5,
      font: fontRegular,
      color: colMuted,
    });
    const rateW = fontRegular.widthOfTextAtSize(rateStr, 10.5);
    page.drawText(rateStr, {
      x: colRateRight - rateW,
      y: firstY,
      size: 10.5,
      font: fontRegular,
      color: colMuted,
    });
    const amtW = fontBold.widthOfTextAtSize(amtStr, 10.5);
    page.drawText(amtStr, {
      x: colAmtRight - amtW,
      y: firstY,
      size: 10.5,
      font: fontBold,
      color: colPrimary,
    });

    y -= 6;
    page.drawLine({
      start: { x: contentX, y },
      end: { x: contentRight, y },
      thickness: 0.6,
      color: colBorder,
      opacity: 0.55,
    });
    y -= 16;
  }

  // --- 4. TOTALS ---
  y -= 4;
  page.drawLine({
    start: { x: contentX, y },
    end: { x: contentRight, y },
    thickness: 0.8,
    color: colBorder,
    dashArray: [3, 3],
  });

  const totalsLeftX = contentRight - 210;
  y -= 20;
  page.drawText("Subtotal", {
    x: totalsLeftX,
    y,
    size: 10,
    font: fontRegular,
    color: colMuted,
  });
  const subStr = safePdfText(formatKsh(order.subtotal));
  const subW = fontBold.widthOfTextAtSize(subStr, 10.5);
  page.drawText(subStr, {
    x: contentRight - subW,
    y,
    size: 10.5,
    font: fontBold,
    color: colText,
  });

  y -= 14;
  page.drawLine({
    start: { x: totalsLeftX, y },
    end: { x: contentRight, y },
    thickness: 1.8,
    color: colPrimary,
  });

  y -= 22;
  page.drawText("TOTAL PAID", {
    x: totalsLeftX,
    y: y + 2,
    size: 10.5,
    font: fontBold,
    color: colPrimary,
  });
  const totalStr = safePdfText(formatKsh(order.total));
  const totalW = fontBold.widthOfTextAtSize(totalStr, 17);
  page.drawText(totalStr, {
    x: contentRight - totalW,
    y,
    size: 17,
    font: fontBold,
    color: colPrimary,
  });

  // --- 5. FOOTER NOTE & PARTNER LOGOS (JKUAT & JHUB) ---
  const footerLineY = cardY + 56;
  page.drawLine({
    start: { x: contentX, y: footerLineY },
    end: { x: contentRight, y: footerLineY },
    thickness: 0.7,
    color: colBorder,
    opacity: 0.7,
  });

  const footerNote = safePdfText(
    order.email
      ? `Confirmation sent to ${order.phone} and ${order.email}.`
      : `Confirmation sent to ${order.phone}.`,
  );
  const noteLines = wrapText(footerNote, fontRegular, 8.5, contentW * 0.62);
  let noteY = footerLineY - 18;
  for (const ln of noteLines) {
    page.drawText(ln, {
      x: contentX,
      y: noteY,
      size: 8.5,
      font: fontRegular,
      color: colOutline,
    });
    noteY -= 12;
  }

  // Embed JKUAT & JHUB Africa logos on the bottom right
  const [jkuatBytes, jhubBytes] = await Promise.all([
    readPublicPng("partners/jkuat.png"),
    readPublicPng("partners/jhub.png"),
  ]);

  let partnerRightX = contentRight;
  if (jhubBytes) {
    const jhubImg = await pdfDoc.embedPng(jhubBytes);
    const dims = jhubImg.scaleToFit(56, 22);
    partnerRightX -= dims.width;
    page.drawImage(jhubImg, {
      x: partnerRightX,
      y: cardY + 18,
      width: dims.width,
      height: dims.height,
      opacity: 0.9,
    });
    partnerRightX -= 10;
  }
  if (jkuatBytes) {
    const jkuatImg = await pdfDoc.embedPng(jkuatBytes);
    const dims = jkuatImg.scaleToFit(56, 22);
    partnerRightX -= dims.width;
    page.drawImage(jkuatImg, {
      x: partnerRightX,
      y: cardY + 18,
      width: dims.width,
      height: dims.height,
      opacity: 0.9,
    });
  }

  return pdfDoc.save();
}

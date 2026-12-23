import QRCode from "https://cdn.jsdelivr.net/npm/qrcode@1.5.4/+esm";

const COSMIC_API = "https://www.cosmicpass.space";
let cosmicUser = null;

document.documentElement.style.visibility = "hidden";

/*  GENERADOR DE ACCESOS  */

const CONFIG = {
  qrSize: 500,
  qrMargin: 2,
  logoPath: "COSMICPASS.png",

  prices: {
    General: "$150 MXN",
    Cortesía: "$0 MXN",
    VIP: "$200 MXN",
    EarlyBird: "500 MXN"
  },

  accessLabels: {
    General: "Preventa",
    Cortesía: "Cortesía",
    VIP: "VIP"
  }
};

let qrReady = false;
let currentTicket = null;

/* =========================================================
   ELEMENTOS DEL DOM
========================================================= */

const elements = {
  form: document.getElementById("ticketForm"),

  nameInput: document.getElementById("name"),
  eventInput: document.getElementById("event"),
  eventImageInput: document.getElementById("eventImage"),
  typeSelect: document.getElementById("type"),

  generateButton: document.getElementById("generateBtn"),
  downloadButton: document.getElementById("downloadQrBtn"),
  printButton: document.getElementById("printBtn"),
  printImageButton: document.getElementById("printImageBtn"),

  previewStatus: document.getElementById("previewStatus"),
  emptyState: document.getElementById("emptyState"),
  ticketCard: document.getElementById("ticketCard"),

  eventName: document.getElementById("eventName"),
  ticketName: document.getElementById("ticketName"),
  ticketDate: document.getElementById("ticketDate"),
  ticketType: document.getElementById("ticketType"),
  ticketIdText: document.getElementById("ticketIdText"),

  qrCanvas: document.getElementById("qrCanvas")
};

/* =========================================================
   INICIALIZACIÓN
========================================================= */

document.addEventListener("DOMContentLoaded",iniciarGeneradorProtegido);


/* VALIDAR ACCESO AL GENERADOR  */

async function iniciarGeneradorProtegido() {

  const params =
    new URLSearchParams(
      window.location.search
    );

  const token =
    params.get("token");


  /* SIN TOKEN = FUERA */

  if (!token) {

    bloquearGenerador();

    return;

  }


  try {

    const response =
      await fetch(
        `${COSMIC_API}/generator/validate?token=${encodeURIComponent(token)}`,
        {
          method: "GET",
          cache: "no-store"
        }
      );


    const data =
      await response.json();


    if (
      !response.ok ||
      !data.success ||
      !data.user
    ) {

      bloquearGenerador();

      return;

    }
    cosmicUser = data.user;

    const producerName = document.getElementById("producerName");

if (producerName) {
  producerName.textContent =
    cosmicUser.productora_nombre || "COSMIC PASS";
}

    if (params.has("token")) {

      window.history.replaceState(
        {},
        document.title,
        window.location.pathname
      );

    }


    document.documentElement.style.visibility =
      "visible";


    initializeGenerator();


  } catch (error) {

    console.error(
      "ERROR VALIDANDO GENERADOR:",
      error
    );


    bloquearGenerador();

  }

}

/*  ACCESO DENEGADO */

function bloquearGenerador() {
  document.documentElement.style.visibility = "hidden";
window.location.replace("https://www.cosmicpass.space/login.html?destino=generador");
}

function initializeGenerator() {
  if (!elements.form) {
    console.error("No se encontró el formulario #ticketForm");
    return;
  }

  elements.form.addEventListener("submit", handleFormSubmit);

  elements.nameInput.addEventListener("input", clearFieldError);
  elements.eventInput.addEventListener("input", clearFieldError);

  setPreviewState("empty");
}

/* =========================================================
   ENVÍO DEL FORMULARIO
========================================================= */

async function handleFormSubmit(event) {
  event.preventDefault();

  const formData = getFormData();

  if (!validateForm(formData)) {
    return;
  }

  setGeneratingState(true);

  try {
    const ticket = createTicket(formData);

    await generateQRCode(ticket);

    currentTicket = ticket;

    updateTicketPreview(ticket);
    setPreviewState("ready");
  } catch (error) {
    console.error("Error generando el acceso:", error);

    setPreviewState("error");

    alert(
      "No fue posible generar el acceso. Revisa los datos e inténtalo nuevamente."
    );
  } finally {
    setGeneratingState(false);
  }
}

/* =========================================================
   DATOS DEL FORMULARIO
========================================================= */

function getFormData() {
  return {
    name: elements.nameInput.value.trim(),
    event: elements.eventInput.value.trim(),
    eventImage: elements.eventImageInput?.value.trim() || "",
    type: elements.typeSelect.value
  };
}

function validateForm(formData) {
  let isValid = true;

  clearAllFieldErrors();

  if (!formData.name) {
    showFieldError(
      elements.nameInput,
      "Ingresa el nombre del asistente."
    );

    isValid = false;
  }

  if (!formData.event) {
    showFieldError(
      elements.eventInput,
      "Ingresa el nombre del evento."
    );

    isValid = false;
  }

  if (formData.eventImage && !/^https?:\/\//i.test(formData.eventImage)) {
    showFieldError(elements.eventImageInput, "La imagen debe usar una URL pública http o https.");
    isValid = false;
  }

  if (!CONFIG.prices[formData.type]) {
    alert("Selecciona un tipo de acceso válido.");
    isValid = false;
  }

  return isValid;
}

/* =========================================================
   CREACIÓN DEL TICKET
========================================================= */

function createTicket(formData) {
  const ticketId = generateSecureId();

  return {
    id: ticketId,
    name: formData.name,
    event: formData.event,
    eventImage: formData.eventImage,
    type: formData.type,
    accessLabel:
      CONFIG.accessLabels[formData.type] || formData.type,
    price:
      CONFIG.prices[formData.type] || "$0 MXN",
    issuedAt: new Date().toISOString(),
    producerName:
  cosmicUser?.productora_nombre || "COSMIC PASS",
  };
}

/* =========================================================
   GENERACIÓN DEL QR
========================================================= */

async function generateQRCode(ticket) {
  qrReady = false;

  const canvas = elements.qrCanvas;

  if (!canvas) {
    throw new Error("No se encontró el canvas del QR.");
  }

  const qrData = encodeTicketData(ticket);

  await QRCode.toCanvas(canvas, qrData, {
    errorCorrectionLevel: "H",
    width: CONFIG.qrSize,
    margin: CONFIG.qrMargin,
    color: {
      dark: "#080a0f",
      light: "#ffffff"
    }
  });

  await drawLogoOnQR(canvas);

  canvas.dataset.ticket = JSON.stringify(ticket);

  qrReady = true;
}

/* =========================================================
   CODIFICACIÓN DEL TICKET
========================================================= */

function encodeTicketData(ticket) {
  return ticket.id;
}

function encodeBase64Unicode(value) {
  const bytes = new TextEncoder().encode(value);

  let binary = "";

  bytes.forEach(byte => {
    binary += String.fromCharCode(byte);
  });

  return btoa(binary);
}

/* =========================================================
   LOGO CENTRAL DEL QR
========================================================= */

function drawLogoOnQR(canvas) {
  return new Promise(resolve => {
    const context = canvas.getContext("2d");

    if (!context) {
      resolve();
      return;
    }

    const logo = new Image();

    logo.src = CONFIG.logoPath;

    logo.onload = () => {
      const logoSize = canvas.width * 0.2;

      const logoX =
        (canvas.width - logoSize) / 2;

      const logoY =
        (canvas.height - logoSize) / 2;

      const centerX = canvas.width / 2;
      const centerY = canvas.height / 2;

      const backgroundRadius =
        logoSize * 0.62;

      context.save();

      context.imageSmoothingEnabled = true;
      context.imageSmoothingQuality = "high";

      context.beginPath();

      context.arc(
        centerX,
        centerY,
        backgroundRadius,
        0,
        Math.PI * 2
      );

      context.fillStyle = "#ffffff";
      context.fill();

      context.beginPath();

      context.arc(
        centerX,
        centerY,
        logoSize / 2,
        0,
        Math.PI * 2
      );

      context.clip();

      context.drawImage(
        logo,
        logoX,
        logoY,
        logoSize,
        logoSize
      );

      context.restore();

      resolve();
    };

    logo.onerror = () => {
      console.warn(
        `No se encontró ${CONFIG.logoPath}. El QR fue generado sin logo.`
      );

      resolve();
    };
  });
}

/* =========================================================
   ACTUALIZACIÓN DE LA VISTA PREVIA
========================================================= */

function updateTicketPreview(ticket) {
  elements.eventName.textContent = ticket.event;
  elements.ticketName.textContent = ticket.name;
  elements.ticketDate.textContent = formatDate(ticket.issuedAt);
  elements.ticketType.textContent =
    `${ticket.accessLabel} · ${ticket.price}`;
  elements.ticketIdText.textContent = ticket.id;
}

function formatDate(dateValue) {
  const date = new Date(dateValue);

  return new Intl.DateTimeFormat("es-MX", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  }).format(date);
}

/* =========================================================
   ESTADOS DE LA INTERFAZ
========================================================= */

function setPreviewState(state) {
  switch (state) {
    case "empty":
      elements.emptyState.classList.remove("hidden");
      elements.ticketCard.classList.add("hidden");

      elements.previewStatus.textContent = "Sin generar";

      elements.downloadButton.disabled = true;
      elements.printButton.disabled = true;
      if (elements.printImageButton) elements.printImageButton.disabled = true;

      break;

    case "generating":
      elements.previewStatus.textContent = "Generando...";

      elements.downloadButton.disabled = true;
      elements.printButton.disabled = true;
      if (elements.printImageButton) elements.printImageButton.disabled = true;

      break;

    case "ready":
      elements.emptyState.classList.add("hidden");
      elements.ticketCard.classList.remove("hidden");

      elements.previewStatus.textContent = "Listo";

      elements.downloadButton.disabled = false;
      elements.printButton.disabled = false;
      if (elements.printImageButton) elements.printImageButton.disabled = false;

      break;

    case "error":
      elements.previewStatus.textContent = "Error";

      elements.downloadButton.disabled = true;
      elements.printButton.disabled = true;
      if (elements.printImageButton) elements.printImageButton.disabled = true;

      break;
  }
}

function setGeneratingState(isGenerating) {
  setPreviewState(
    isGenerating
      ? "generating"
      : qrReady
        ? "ready"
        : "empty"
  );

  elements.generateButton.disabled = isGenerating;

  elements.generateButton.innerHTML = isGenerating
    ? `
      <span>Generando acceso...</span>
      <span aria-hidden="true">···</span>
    `
    : `
      <span>Generar acceso</span>
      <span aria-hidden="true">→</span>
    `;
}

/* =========================================================
   ERRORES DE CAMPOS
========================================================= */

function showFieldError(input, message) {
  input.classList.add("field-error");
  input.setAttribute("aria-invalid", "true");

  const group = input.closest(".field-group");

  if (!group) {
    return;
  }

  let errorMessage =
    group.querySelector(".field-error-message");

  if (!errorMessage) {
    errorMessage = document.createElement("small");

    errorMessage.className =
      "field-error-message";

    group.appendChild(errorMessage);
  }

  errorMessage.textContent = message;

  if (document.activeElement !== input) {
    input.focus();
  }
}

function clearFieldError(event) {
  const input = event.target;

  input.classList.remove("field-error");
  input.removeAttribute("aria-invalid");

  const group = input.closest(".field-group");

  if (!group) {
    return;
  }

  const errorMessage =
    group.querySelector(".field-error-message");

  if (errorMessage) {
    errorMessage.remove();
  }
}

function clearAllFieldErrors() {
  document
    .querySelectorAll(".field-error")
    .forEach(element => {
      element.classList.remove("field-error");
      element.removeAttribute("aria-invalid");
    });

  document
    .querySelectorAll(".field-error-message")
    .forEach(element => {
      element.remove();
    });
}

/* =========================================================
   GENERACIÓN DE ID SEGURO
========================================================= */

function generateSecureId() {
  const randomBytes = new Uint8Array(12);

  crypto.getRandomValues(randomBytes);

  const randomPart = Array
    .from(randomBytes)
    .map(byte =>
      byte
        .toString(16)
        .padStart(2, "0")
    )
    .join("")
    .toUpperCase();

  return `NYX-${randomPart}`;
}

/* =========================================================
   DESCARGA DEL QR EN PNG
========================================================= */

function downloadQR() {
  if (!qrReady || !currentTicket) {
    alert("Primero genera un acceso.");
    return;
  }

  const canvas = elements.qrCanvas;

  if (!canvas) {
    alert("No se encontró el código QR.");
    return;
  }

  const fileName =
    createSafeFileName(
      `QR-${currentTicket.event}-${currentTicket.name}`
    );

  const link = document.createElement("a");

  link.download = `${fileName}.png`;
  link.href = canvas.toDataURL("image/png", 1);

  document.body.appendChild(link);

  link.click();
  link.remove();
}

function printTicket() {
  if (!qrReady || !currentTicket) {
    alert("Primero genera un acceso.");
    return;
  }

  if (!window.jspdf) {
    alert("No se pudo cargar el generador PDF.");
    return;
  }

  const canvas = elements.qrCanvas;

  if (!canvas) {
    alert("No se encontró el código QR.");
    return;
  }

  try {
    const { jsPDF } = window.jspdf;

    const pdf = new jsPDF({
      orientation: "landscape",
      unit: "mm",
      format: "a4"
    });

    const qrImage = canvas.toDataURL("image/png", 1);

    const COLORS = {
      page: [244, 243, 248],
      white: [255, 255, 255],
      ink: [18, 18, 24],
      muted: [105, 108, 121],
      line: [226, 225, 233],
      soft: [248, 247, 251],
      accent: [120, 87, 255],
      accentSoft: [239, 235, 255],
      accentInk: [84, 57, 198],
      successSoft: [239, 252, 244],
      successInk: [21, 128, 61]
    };

    const compactDate = new Intl.DateTimeFormat("es-MX", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    }).format(new Date(currentTicket.issuedAt));

    const drawLabel = (text, px, py) => {
      pdf.setTextColor(...COLORS.muted);
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(7.5);
      pdf.text(text.toUpperCase(), px, py);
    };

    const drawInfoCard = ({ x, y, width, label, value, accent = false }) => {
      pdf.setFillColor(...(accent ? COLORS.accentSoft : COLORS.soft));
      pdf.setDrawColor(...(accent ? [220, 212, 255] : COLORS.line));
      pdf.roundedRect(x, y, width, 24, 4, 4, "FD");

      pdf.setTextColor(...(accent ? COLORS.accentInk : COLORS.muted));
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(6.8);
      pdf.text(label.toUpperCase(), x + 5, y + 7.5);

      pdf.setTextColor(...COLORS.ink);
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(10.5);

      const valueLines = pdf.splitTextToSize(String(value), width - 10).slice(0, 2);
      pdf.text(valueLines, x + 5, y + 16);
    };

    /* =========================
       PÁGINA
    ========================= */

    pdf.setFillColor(...COLORS.page);
    pdf.rect(0, 0, 297, 210, "F");

    /* Detalle decorativo sutil */
    pdf.setFillColor(...COLORS.accentSoft);
    pdf.circle(286, 16, 28, "F");
    pdf.setFillColor(235, 232, 246);
    pdf.circle(10, 202, 34, "F");

    /* =========================
       TICKET PRINCIPAL
    ========================= */

    const x = 16;
    const y = 20;
    const width = 265;
    const height = 170;

    pdf.setFillColor(...COLORS.white);
    pdf.setDrawColor(...COLORS.line);
    pdf.roundedRect(x, y, width, height, 7, 7, "FD");

    /* Acento superior limpio */
    pdf.setFillColor(...COLORS.accent);
    pdf.roundedRect(x, y, width, 6, 7, 7, "F");
    pdf.rect(x, y + 3, width, 3, "F");

    /* =========================
       ENCABEZADO
    ========================= */

    pdf.setFillColor(...COLORS.accentSoft);
    pdf.roundedRect(x + 14, y + 17, 36, 9, 4.5, 4.5, "F");

    pdf.setTextColor(...COLORS.accentInk);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(7.2);
    pdf.text("ACCESO DIGITAL", x + 32, y + 22.8, { align: "center" });

    /* Wordmark sin cuadro negro */
    pdf.setTextColor(...COLORS.ink);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(11);
    
const producerName = currentTicket.producerName || "COSMIC PASS";

pdf.setTextColor(...COLORS.ink);
pdf.setFont("helvetica", "bold");

let producerFontSize = 11;
pdf.setFontSize(producerFontSize);

while (
  pdf.getTextWidth(producerName) > 90 &&
  producerFontSize > 6
) {
  producerFontSize--;
  pdf.setFontSize(producerFontSize);
}

pdf.text(producerName, x + width - 14, y + 19.5, {
  align: "right"
});

pdf.setTextColor(...COLORS.accent);
pdf.setFontSize(7);
pdf.text("DIGITAL ACCESS", x + width - 14, y + 25.5, {
  align: "right"
});

    const eventMaxWidth = 158;
    let eventFontSize = 26;
    let eventLines;

    do {
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(eventFontSize);
      eventLines = pdf.splitTextToSize(currentTicket.event, eventMaxWidth);
      eventFontSize -= 1;
    } while (eventLines.length > 2 && eventFontSize > 18);

    pdf.setTextColor(...COLORS.ink);
    pdf.setFontSize(eventFontSize + 1);
    pdf.text(eventLines.slice(0, 2), x + 14, y + 40);

    pdf.setTextColor(...COLORS.muted);
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(8.8);
    pdf.text(
      "Presenta este acceso en la entrada. El código QR es individual y de un solo uso.",
      x + 14,
      y + 58
    );

    pdf.setDrawColor(...COLORS.line);
    pdf.line(x + 14, y + 66, x + width - 14, y + 66);

    /* =========================
       ZONA IZQUIERDA · DATOS
    ========================= */

    const leftX = x + 14;
    const leftWidth = 158;
    const contentY = y + 80;

    drawLabel("Asistente", leftX, contentY);

    let nameFontSize = 18;
    let nameLines;

    do {
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(nameFontSize);
      nameLines = pdf.splitTextToSize(currentTicket.name, leftWidth - 4);
      nameFontSize -= 1;
    } while (nameLines.length > 2 && nameFontSize > 13);

    pdf.setTextColor(...COLORS.ink);
    pdf.setFontSize(nameFontSize + 1);
    pdf.text(nameLines.slice(0, 2), leftX, contentY + 11);

    const cardsY = y + 111;
    const gap = 5;
    const cardWidth = (leftWidth - gap * 2) / 3;

    drawInfoCard({
      x: leftX,
      y: cardsY,
      width: cardWidth,
      label: "Emisión",
      value: compactDate
    });

    drawInfoCard({
      x: leftX + cardWidth + gap,
      y: cardsY,
      width: cardWidth,
      label: "Acceso",
      value: currentTicket.accessLabel,
      accent: true
    });

    drawInfoCard({
      x: leftX + (cardWidth + gap) * 2,
      y: cardsY,
      width: cardWidth,
      label: "Precio",
      value: currentTicket.price
    });

    /* ID / Folio */
    pdf.setFillColor(...COLORS.soft);
    pdf.setDrawColor(...COLORS.line);
    pdf.roundedRect(leftX, y + 142, leftWidth, 17, 4, 4, "FD");

    pdf.setTextColor(...COLORS.muted);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(6.8);
    pdf.text("ID DEL TICKET", leftX + 5, y + 148.5);

    pdf.setTextColor(73, 76, 87);
    pdf.setFont("courier", "normal");
    pdf.setFontSize(7.6);
    pdf.text(currentTicket.id, leftX + 5, y + 155.2);

    /* =========================
       SEPARADOR / QR
    ========================= */

    const separatorX = x + 181;
    pdf.setDrawColor(214, 212, 223);
    pdf.setLineDashPattern([1.5, 1.5], 0);
    pdf.line(separatorX, y + 76, separatorX, y + 159);
    pdf.setLineDashPattern([], 0);

    /* Muescas visuales tipo ticket */
    pdf.setFillColor(...COLORS.page);
    pdf.circle(separatorX, y + 73, 4.2, "F");
    pdf.circle(separatorX, y + 163, 4.2, "F");

    const qrCardX = x + 193;
    const qrCardY = y + 76;
    const qrCardW = 58;
    const qrCardH = 83;

    pdf.setFillColor(...COLORS.soft);
    pdf.setDrawColor(...COLORS.line);
    pdf.roundedRect(qrCardX, qrCardY, qrCardW, qrCardH, 6, 6, "FD");

    pdf.setTextColor(...COLORS.ink);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(8.5);
    pdf.text("VALIDA TU ACCESO", qrCardX + qrCardW / 2, qrCardY + 10, {
      align: "center"
    });

    pdf.setFillColor(...COLORS.white);
    pdf.setDrawColor(232, 230, 238);
    pdf.roundedRect(qrCardX + 7, qrCardY + 15, 44, 44, 4, 4, "FD");

    pdf.addImage(
      qrImage,
      "PNG",
      qrCardX + 9,
      qrCardY + 17,
      40,
      40
    );

    pdf.setFillColor(...COLORS.successSoft);
    pdf.roundedRect(qrCardX + 10, qrCardY + 64, 38, 8, 4, 4, "F");

    pdf.setTextColor(...COLORS.successInk);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(6.8);
    pdf.text("LISTO PARA ESCANEAR", qrCardX + qrCardW / 2, qrCardY + 69.2, {
      align: "center"
    });

    pdf.setTextColor(...COLORS.muted);
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(6.6);
    pdf.text("Brillo alto · QR completo", qrCardX + qrCardW / 2, qrCardY + 78, {
      align: "center"
    });

    /* =========================
       PIE
    ========================= */

    pdf.setFillColor(...COLORS.accent);
    pdf.circle(x + 15.8, y + 166.2, 1.25, "F");

    pdf.setTextColor(...COLORS.muted);
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(7.2);
    pdf.text(
      "Protege tu acceso: no compartas capturas del QR antes del evento.",
      x + 20,
      y + 168.5
    );

    pdf.setTextColor(...COLORS.muted);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(7.2);
    pdf.text("COSMIC PASS", x + width - 14, y + 168.5, { align: "right" });

    /* =========================
       DESCARGA
    ========================= */

    const fileName = createSafeFileName(
      `Acceso-${currentTicket.event}-${currentTicket.name}`
    );

    const pdfBlob = pdf.output("blob");
    const pdfUrl = URL.createObjectURL(pdfBlob);
    const link = document.createElement("a");

    link.href = pdfUrl;
    link.download = `${fileName}.pdf`;

    document.body.appendChild(link);
    link.click();
    link.remove();

    setTimeout(() => {
      URL.revokeObjectURL(pdfUrl);
    }, 5000);
  } catch (error) {
    console.error("Error generando PDF:", error);
    alert("No se pudo generar el PDF. Revisa la consola.");
  }
}

/* =========================================================
   PDF ALTERNATIVO · CON IMAGEN DEL EVENTO
========================================================= */

async function loadEventImage(url) {
  if (!url) return null;

  return new Promise((resolve, reject) => {
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = image.naturalWidth;
        canvas.height = image.naturalHeight;
        const context = canvas.getContext("2d");
        context.drawImage(image, 0, 0);
        resolve(canvas.toDataURL("image/jpeg", 0.92));
      } catch (error) {
        reject(new Error("El servidor de la imagen no permite utilizarla en el PDF (CORS)."));
      }
    };
    image.onerror = () => reject(new Error("No se pudo cargar la imagen. Verifica que la URL sea pública y correcta."));
    image.src = url;
  });
}

async function printTicketWithImage() {
  if (!qrReady || !currentTicket) {
    alert("Primero genera un acceso.");
    return;
  }
  if (!window.jspdf) {
    alert("No se pudo cargar el generador PDF.");
    return;
  }
  if (!currentTicket.eventImage) {
    alert("Agrega la URL de la imagen del evento antes de generar el acceso.");
    elements.eventImageInput?.focus();
    return;
  }

  const button = elements.printImageButton;
  if (button) button.disabled = true;

  try {
    const eventImage = await loadEventImage(currentTicket.eventImage);
    const { jsPDF } = window.jspdf;
    const pdf = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
    const qrImage = elements.qrCanvas.toDataURL("image/png", 1);
    const C = {
      page: [244, 243, 248], white: [255, 255, 255], ink: [18, 18, 24],
      muted: [105, 108, 121], line: [226, 225, 233], soft: [248, 247, 251],
      accent: [120, 87, 255], accentSoft: [239, 235, 255], accentInk: [84, 57, 198],
      successSoft: [239, 252, 244], successInk: [21, 128, 61]
    };
    const x = 16, y = 20, width = 265, height = 170;
    const producerName = currentTicket.producerName || "COSMIC PASS";
    const issued = new Intl.DateTimeFormat("es-MX", {
      day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit"
    }).format(new Date(currentTicket.issuedAt));

    const label = (value, px, py) => {
      pdf.setTextColor(...C.muted); pdf.setFont("helvetica", "bold");
      pdf.setFontSize(7.2); pdf.text(value.toUpperCase(), px, py);
    };
    const infoCard = (px, py, w, title, value, accent = false) => {
      pdf.setFillColor(...(accent ? C.accentSoft : C.soft));
      pdf.setDrawColor(...(accent ? [220, 212, 255] : C.line));
      pdf.roundedRect(px, py, w, 24, 4, 4, "FD");
      pdf.setTextColor(...(accent ? C.accentInk : C.muted));
      pdf.setFont("helvetica", "bold"); pdf.setFontSize(6.8);
      pdf.text(title.toUpperCase(), px + 5, py + 7.5);
      pdf.setTextColor(...C.ink); pdf.setFontSize(10.2);
      pdf.text(pdf.splitTextToSize(String(value), w - 10).slice(0, 2), px + 5, py + 16);
    };

    pdf.setFillColor(...C.page); pdf.rect(0, 0, 297, 210, "F");
    pdf.setFillColor(...C.accentSoft); pdf.circle(286, 16, 28, "F");
    pdf.setFillColor(235, 232, 246); pdf.circle(10, 202, 34, "F");
    pdf.setFillColor(...C.white); pdf.setDrawColor(...C.line);
    pdf.roundedRect(x, y, width, height, 7, 7, "FD");
    pdf.setFillColor(...C.accent); pdf.roundedRect(x, y, width, 6, 7, 7, "F");
    pdf.rect(x, y + 3, width, 3, "F");

    pdf.setFillColor(...C.accentSoft); pdf.roundedRect(x + 14, y + 17, 36, 9, 4.5, 4.5, "F");
    pdf.setTextColor(...C.accentInk); pdf.setFont("helvetica", "bold"); pdf.setFontSize(7.2);
    pdf.text("ACCESO DIGITAL", x + 32, y + 22.8, { align: "center" });
    pdf.setTextColor(...C.ink); pdf.setFont("helvetica", "bold");
    let producerSize = 11;
    while (pdf.getTextWidth(producerName) > 90 && producerSize > 6) {
      producerSize--; pdf.setFontSize(producerSize);
    }
    pdf.text(producerName, x + width - 14, y + 19.5, { align: "right" });
    pdf.setTextColor(...C.accent); pdf.setFontSize(7);
    pdf.text("DIGITAL ACCESS", x + width - 14, y + 25.5, { align: "right" });

    // Imagen del evento: marco fijo con recorte proporcional.
    const imageX = x + 14, imageY = y + 32, imageW = 43, imageH = 31;
    pdf.setFillColor(...C.soft); pdf.setDrawColor(...C.line);
    pdf.roundedRect(imageX, imageY, imageW, imageH, 3, 3, "FD");
    pdf.addImage(eventImage, "JPEG", imageX + 0.7, imageY + 0.7, imageW - 1.4, imageH - 1.4, undefined, "FAST");

    const titleX = x + 65;
    pdf.setTextColor(...C.ink); pdf.setFont("helvetica", "bold");
    let eventSize = 22;
    let eventLines;
    do {
      pdf.setFontSize(eventSize);
      eventLines = pdf.splitTextToSize(currentTicket.event, 115);
      eventSize--;
    } while (eventLines.length > 2 && eventSize > 15);
    pdf.setFontSize(eventSize + 1);
    pdf.text(eventLines.slice(0, 2), titleX, y + 43);
    pdf.setTextColor(...C.muted); pdf.setFont("helvetica", "normal"); pdf.setFontSize(8.3);
    pdf.text("Presenta este acceso en la entrada. El código QR es individual y de un solo uso.", titleX, y + 58);
    pdf.setDrawColor(...C.line); pdf.line(x + 14, y + 66, x + width - 14, y + 66);

    const leftX = x + 14, leftWidth = 158, contentY = y + 80;
    label("Asistente", leftX, contentY);
    pdf.setTextColor(...C.ink); pdf.setFont("helvetica", "bold");
    let nameSize = 18, nameLines;
    do {
      pdf.setFontSize(nameSize);
      nameLines = pdf.splitTextToSize(currentTicket.name, leftWidth - 4);
      nameSize--;
    } while (nameLines.length > 2 && nameSize > 13);
    pdf.setFontSize(nameSize + 1); pdf.text(nameLines.slice(0, 2), leftX, contentY + 11);

    const cardsY = y + 111, gap = 5, cardWidth = (leftWidth - gap * 2) / 3;
    infoCard(leftX, cardsY, cardWidth, "Emisión", issued);
    infoCard(leftX + cardWidth + gap, cardsY, cardWidth, "Acceso", currentTicket.accessLabel, true);
    infoCard(leftX + (cardWidth + gap) * 2, cardsY, cardWidth, "Precio", currentTicket.price);

    pdf.setFillColor(...C.soft); pdf.setDrawColor(...C.line);
    pdf.roundedRect(leftX, y + 142, leftWidth, 17, 4, 4, "FD");
    label("ID del ticket", leftX + 5, y + 148.5);
    pdf.setTextColor(73, 76, 87); pdf.setFont("courier", "normal"); pdf.setFontSize(7.6);
    pdf.text(currentTicket.id, leftX + 5, y + 155.2);

    const separatorX = x + 181;
    pdf.setDrawColor(214, 212, 223); pdf.setLineDashPattern([1.5, 1.5], 0);
    pdf.line(separatorX, y + 76, separatorX, y + 159); pdf.setLineDashPattern([], 0);
    pdf.setFillColor(...C.page); pdf.circle(separatorX, y + 73, 4.2, "F"); pdf.circle(separatorX, y + 163, 4.2, "F");
    const qx = x + 193, qy = y + 76, qw = 58, qh = 83;
    pdf.setFillColor(...C.soft); pdf.setDrawColor(...C.line); pdf.roundedRect(qx, qy, qw, qh, 6, 6, "FD");
    pdf.setTextColor(...C.ink); pdf.setFont("helvetica", "bold"); pdf.setFontSize(8.5);
    pdf.text("VALIDA TU ACCESO", qx + qw / 2, qy + 10, { align: "center" });
    pdf.setFillColor(...C.white); pdf.setDrawColor(232, 230, 238); pdf.roundedRect(qx + 7, qy + 15, 44, 44, 4, 4, "FD");
    pdf.addImage(qrImage, "PNG", qx + 9, qy + 17, 40, 40);
    pdf.setFillColor(...C.successSoft); pdf.roundedRect(qx + 10, qy + 64, 38, 8, 4, 4, "F");
    pdf.setTextColor(...C.successInk); pdf.setFont("helvetica", "bold"); pdf.setFontSize(6.8);
    pdf.text("LISTO PARA ESCANEAR", qx + qw / 2, qy + 69.2, { align: "center" });
    pdf.setTextColor(...C.muted); pdf.setFont("helvetica", "normal"); pdf.setFontSize(6.6);
    pdf.text("Brillo alto · QR completo", qx + qw / 2, qy + 78, { align: "center" });

    pdf.setFillColor(...C.accent); pdf.circle(x + 15.8, y + 166.2, 1.25, "F");
    pdf.setTextColor(...C.muted); pdf.setFont("helvetica", "normal"); pdf.setFontSize(7.2);
    pdf.text("Protege tu acceso: no compartas capturas del QR antes del evento.", x + 20, y + 168.5);
    pdf.setFont("helvetica", "bold"); pdf.text("COSMIC PASS", x + width - 14, y + 168.5, { align: "right" });

    const fileName = createSafeFileName(`Acceso-${currentTicket.event}-${currentTicket.name}-con-imagen`);
    const blobUrl = URL.createObjectURL(pdf.output("blob"));
    const link = document.createElement("a");
    link.href = blobUrl; link.download = `${fileName}.pdf`;
    document.body.appendChild(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(blobUrl), 5000);
  } catch (error) {
    console.error("Error generando PDF con imagen:", error);
    alert(error.message || "No se pudo generar el PDF con imagen.");
  } finally {
    if (button) button.disabled = false;
  }
}

/* =========================================================
   UTILIDADES
========================================================= */

function createSafeFileName(value) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9-_ ]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 100);
}

function escapeHTML(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

/* =========================================================
   FUNCIONES GLOBALES PARA LOS ONCLICK DEL HTML
========================================================= */

window.downloadQR = downloadQR;
window.printTicket = printTicket;
window.printTicketWithImage = printTicketWithImage;
import QRCode from "https://cdn.jsdelivr.net/npm/qrcode@1.5.4/+esm";

/* =========================================================
   COSMIC PASS · GENERADOR DE ACCESOS
========================================================= */

const CONFIG = {
  qrSize: 500,
  qrMargin: 2,
  logoPath: "COSMICPASS.png",

  prices: {
    General: "$150 MXN",
    Cortesía: "$0 MXN",
    VIP: "$200 MXN"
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
  typeSelect: document.getElementById("type"),

  generateButton: document.getElementById("generateBtn"),
  downloadButton: document.getElementById("downloadQrBtn"),
  printButton: document.getElementById("printBtn"),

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

document.addEventListener("DOMContentLoaded", initializeGenerator);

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
    type: formData.type,
    accessLabel:
      CONFIG.accessLabels[formData.type] || formData.type,
    price:
      CONFIG.prices[formData.type] || "$0 MXN",
    issuedAt: new Date().toISOString()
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
  const ticketJson = JSON.stringify(ticket);

  const encodedTicket = encodeBase64Unicode(ticketJson);

  return `CPASS|${encodedTicket}`;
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

      break;

    case "generating":
      elements.previewStatus.textContent = "Generando...";

      elements.downloadButton.disabled = true;
      elements.printButton.disabled = true;

      break;

    case "ready":
      elements.emptyState.classList.add("hidden");
      elements.ticketCard.classList.remove("hidden");

      elements.previewStatus.textContent = "Listo";

      elements.downloadButton.disabled = false;
      elements.printButton.disabled = false;

      break;

    case "error":
      elements.previewStatus.textContent = "Error";

      elements.downloadButton.disabled = true;
      elements.printButton.disabled = true;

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

    const qrImage =
      canvas.toDataURL("image/png", 1);

    /* =========================
       FONDO
    ========================= */

    pdf.setFillColor(245, 246, 248);
    pdf.rect(0, 0, 297, 210, "F");

    /* =========================
       TICKET
    ========================= */

    const x = 18;
    const y = 28;
    const width = 261;
    const height = 154;

    pdf.setFillColor(255, 255, 255);
    pdf.setDrawColor(220, 224, 230);

    pdf.roundedRect(
      x,
      y,
      width,
      height,
      6,
      6,
      "FD"
    );

    /* Barra superior */

    pdf.setFillColor(11, 13, 18);

    pdf.roundedRect(
      x,
      y,
      width,
      8,
      6,
      6,
      "F"
    );

    pdf.rect(
      x,
      y + 4,
      width,
      4,
      "F"
    );

    /* =========================
       ENCABEZADO
    ========================= */

    pdf.setTextColor(100, 107, 118);
    pdf.setFontSize(9);
    pdf.setFont("helvetica", "bold");

    pdf.text(
      "ACCESO INDIVIDUAL",
      x + 14,
      y + 25
    );

    pdf.setTextColor(11, 13, 18);
    pdf.setFontSize(22);

    const evento =
      pdf.splitTextToSize(
        currentTicket.event,
        145
      );

    pdf.text(
      evento,
      x + 14,
      y + 37
    );

    /* CP */

    pdf.setFillColor(11, 13, 18);

    pdf.roundedRect(
      x + 222,
      y + 17,
      24,
      24,
      5,
      5,
      "F"
    );

    pdf.setTextColor(255, 255, 255);
    pdf.setFontSize(12);

    pdf.text(
      "CP",
      x + 234,
      y + 32,
      {
        align: "center"
      }
    );

    /* Línea */

    pdf.setDrawColor(230, 232, 236);

    pdf.line(
      x + 14,
      y + 51,
      x + 247,
      y + 51
    );

    /* =========================
       INFORMACIÓN
    ========================= */

    pdf.setTextColor(115, 122, 134);
    pdf.setFontSize(8);

    pdf.text(
      "ASISTENTE",
      x + 14,
      y + 67
    );

    pdf.setTextColor(11, 13, 18);
    pdf.setFontSize(14);
    pdf.setFont("helvetica", "bold");

    const nombre =
      pdf.splitTextToSize(
        currentTicket.name,
        125
      );

    pdf.text(
      nombre,
      x + 14,
      y + 77
    );

    /* Fecha */

    pdf.setTextColor(115, 122, 134);
    pdf.setFontSize(8);

    pdf.text(
      "FECHA DE EMISIÓN",
      x + 14,
      y + 98
    );

    pdf.setTextColor(30, 33, 39);
    pdf.setFontSize(10);
    pdf.setFont("helvetica", "normal");

    pdf.text(
      formatDate(currentTicket.issuedAt),
      x + 14,
      y + 107
    );

    /* Tipo */

    pdf.setTextColor(115, 122, 134);
    pdf.setFontSize(8);

    pdf.text(
      "TIPO DE ACCESO",
      x + 82,
      y + 98
    );

    pdf.setTextColor(30, 33, 39);
    pdf.setFontSize(10);
    pdf.setFont("helvetica", "bold");

    pdf.text(
      currentTicket.accessLabel,
      x + 82,
      y + 107
    );

    /* Precio */

    pdf.setTextColor(115, 122, 134);
    pdf.setFontSize(8);

    pdf.text(
      "PRECIO",
      x + 132,
      y + 98
    );

    pdf.setTextColor(30, 33, 39);
    pdf.setFontSize(10);
    pdf.setFont("helvetica", "bold");

    pdf.text(
      currentTicket.price,
      x + 132,
      y + 107
    );

    /* ID */

    pdf.setTextColor(115, 122, 134);
    pdf.setFontSize(8);

    pdf.text(
      "ID DEL TICKET",
      x + 14,
      y + 125
    );

    pdf.setTextColor(70, 75, 84);
    pdf.setFontSize(8);
    pdf.setFont("courier", "normal");

    pdf.text(
      currentTicket.id,
      x + 14,
      y + 134
    );

    /* =========================
       QR
    ========================= */

    pdf.setFillColor(248, 249, 250);
    pdf.setDrawColor(230, 232, 236);

    pdf.roundedRect(
      x + 177,
      y + 58,
      70,
      82,
      5,
      5,
      "FD"
    );

    pdf.addImage(
      qrImage,
      "PNG",
      x + 184,
      y + 64,
      56,
      56
    );

    pdf.setTextColor(100, 107, 118);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(8);

    pdf.text(
      "ESCANEA PARA VALIDAR",
      x + 212,
      y + 130,
      {
        align: "center"
      }
    );

    /* =========================
       PIE
    ========================= */

    pdf.setTextColor(100, 107, 118);
    pdf.setFontSize(8);
    pdf.setFont("helvetica", "normal");

    pdf.text(
      "Este QR es único. Evita compartirlo antes del evento.",
      x + 14,
      y + 146
    );

    /* =========================
       DESCARGA
    ========================= */

    const fileName =
      createSafeFileName(
        `Acceso-${currentTicket.event}-${currentTicket.name}`
      );

    const pdfBlob =
      pdf.output("blob");

    const pdfUrl =
      URL.createObjectURL(pdfBlob);

    const link =
      document.createElement("a");

    link.href = pdfUrl;

    link.download =
      `${fileName}.pdf`;

    document.body.appendChild(link);

    link.click();

    link.remove();

    setTimeout(() => {
      URL.revokeObjectURL(pdfUrl);
    }, 5000);

  } catch (error) {

    console.error(
      "Error generando PDF:",
      error
    );

    alert(
      "No se pudo generar el PDF. Revisa la consola."
    );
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
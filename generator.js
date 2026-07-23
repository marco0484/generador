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

/* =========================================================
   IMPRESIÓN Y DESCARGA COMO PDF
========================================================= */

function printTicket() {
  if (!qrReady || !currentTicket) {
    alert("Primero genera un acceso.");
    return;
  }

  const canvas = elements.qrCanvas;

  if (!canvas) {
    alert("No se encontró el código QR.");
    return;
  }

  const qrImage =
    canvas.toDataURL("image/png", 1);

  const printWindow = window.open(
    "",
    "_blank",
    "width=950,height=750"
  );

  if (!printWindow) {
    alert(
      "El navegador bloqueó la ventana del PDF. Permite las ventanas emergentes e inténtalo nuevamente."
    );

    return;
  }

  const safeTicket = {
    event: escapeHTML(currentTicket.event),
    name: escapeHTML(currentTicket.name),
    accessLabel: escapeHTML(currentTicket.accessLabel),
    type: escapeHTML(currentTicket.type),
    price: escapeHTML(currentTicket.price),
    id: escapeHTML(currentTicket.id),
    date: escapeHTML(formatDate(currentTicket.issuedAt))
  };

  printWindow.document.write(`
    <!DOCTYPE html>

    <html lang="es">
      <head>
        <meta charset="UTF-8">

        <meta
          name="viewport"
          content="width=device-width, initial-scale=1.0"
        >

        <title>
          Acceso ${safeTicket.event}
        </title>

        <style>
          * {
            box-sizing: border-box;
          }

          body {
            margin: 0;
            padding: 40px;
            background: #f1f3f6;
            color: #0b0d12;
            font-family:
              Inter,
              Arial,
              sans-serif;
          }

          .print-page {
            width: 100%;
            max-width: 820px;
            margin: 0 auto;
          }

          .ticket {
            position: relative;
            overflow: hidden;
            background: #ffffff;
            border: 1px solid #dfe3e8;
            border-radius: 24px;
            box-shadow:
              0 24px 60px
              rgba(11, 13, 18, 0.12);
          }

          .ticket-accent {
            height: 8px;
            background: #0b0d12;
          }

          .ticket-header {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 30px;
            padding: 30px;
            border-bottom: 1px solid #e7e9ed;
          }

          .ticket-kicker {
            display: block;
            margin-bottom: 8px;
            color: #6b7280;
            font-size: 12px;
            font-weight: 700;
            letter-spacing: 0.12em;
            text-transform: uppercase;
          }

          h1 {
            margin: 0;
            font-size: 30px;
            line-height: 1.1;
          }

          .ticket-brand {
            display: grid;
            width: 58px;
            height: 58px;
            place-items: center;
            flex-shrink: 0;
            border-radius: 18px;
            background: #0b0d12;
            color: #ffffff;
            font-size: 18px;
            font-weight: 800;
          }

          .ticket-body {
            display: grid;
            grid-template-columns:
              minmax(0, 1fr)
              270px;
            gap: 32px;
            padding: 30px;
          }

          .ticket-information {
            display: grid;
            grid-template-columns:
              repeat(2, minmax(0, 1fr));
            gap: 22px;
            align-content: start;
          }

          .ticket-data-wide,
          .ticket-code {
            grid-column: 1 / -1;
          }

          .label {
            display: block;
            margin-bottom: 6px;
            color: #747b87;
            font-size: 11px;
            font-weight: 700;
            letter-spacing: 0.08em;
            text-transform: uppercase;
          }

          .value {
            display: block;
            font-size: 17px;
            line-height: 1.4;
          }

          .ticket-code {
            margin-top: 4px;
            padding-top: 20px;
            border-top: 1px solid #e7e9ed;
          }

          code {
            display: block;
            color: #414753;
            font-family:
              "Courier New",
              monospace;
            font-size: 12px;
            line-height: 1.5;
            overflow-wrap: anywhere;
          }

          .ticket-right {
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            gap: 12px;
            min-height: 280px;
            padding: 18px;
            border: 1px solid #e7e9ed;
            border-radius: 20px;
            background: #f8f9fa;
          }

          .ticket-right img {
            display: block;
            width: 100%;
            max-width: 230px;
            height: auto;
            border-radius: 10px;
          }

          .ticket-right span {
            color: #68707c;
            font-size: 11px;
            font-weight: 700;
            letter-spacing: 0.05em;
            text-transform: uppercase;
          }

          .ticket-warning {
            display: flex;
            align-items: center;
            gap: 10px;
            padding: 18px 30px;
            border-top: 1px solid #e7e9ed;
            background: #f7f8fa;
            color: #505762;
            font-size: 13px;
            font-weight: 500;
          }

          .print-note {
            margin: 18px 0 0;
            color: #747b87;
            font-size: 11px;
            text-align: center;
          }

          @media print {
            @page {
              size: auto;
              margin: 12mm;
            }

            body {
              padding: 0;
              background: #ffffff;
            }

            .ticket {
              box-shadow: none;
              break-inside: avoid;
            }

            .print-note {
              display: none;
            }
          }

          @media (max-width: 700px) {
            body {
              padding: 16px;
            }

            .ticket-body {
              grid-template-columns: 1fr;
            }

            .ticket-information {
              grid-template-columns: 1fr;
            }

            .ticket-data-wide,
            .ticket-code {
              grid-column: auto;
            }
          }
        </style>
      </head>

      <body>
        <main class="print-page">
          <article class="ticket">
            <div class="ticket-accent"></div>

            <header class="ticket-header">
              <div>
                <span class="ticket-kicker">
                  Acceso individual
                </span>

                <h1>${safeTicket.event}</h1>
              </div>

              <div class="ticket-brand">
                CP
              </div>
            </header>

            <div class="ticket-body">
              <section class="ticket-information">
                <div class="ticket-data ticket-data-wide">
                  <span class="label">
                    Asistente
                  </span>

                  <strong class="value">
                    ${safeTicket.name}
                  </strong>
                </div>

                <div class="ticket-data">
                  <span class="label">
                    Fecha de emisión
                  </span>

                  <strong class="value">
                    ${safeTicket.date}
                  </strong>
                </div>

                <div class="ticket-data">
                  <span class="label">
                    Tipo de acceso
                  </span>

                  <strong class="value">
                    ${safeTicket.accessLabel}
                  </strong>
                </div>

                <div class="ticket-data">
                  <span class="label">
                    Precio
                  </span>

                  <strong class="value">
                    ${safeTicket.price}
                  </strong>
                </div>

                <div class="ticket-code">
                  <span class="label">
                    ID del ticket
                  </span>

                  <code>
                    ${safeTicket.id}
                  </code>
                </div>
              </section>

              <aside class="ticket-right">
                <img
                  src="${qrImage}"
                  alt="Código QR del acceso"
                >

                <span>
                  Escanea para validar
                </span>
              </aside>
            </div>

            <footer class="ticket-warning">
              <span>🔒</span>

              <span>
                Este QR es único. Evita compartirlo antes del evento.
              </span>
            </footer>
          </article>

          <p class="print-note">
            Cosmic Pass · Acceso digital generado automáticamente
          </p>
        </main>
      </body>
    </html>
  `);

  printWindow.document.close();

  printWindow.onload = () => {
    window.setTimeout(() => {
      printWindow.focus();
      printWindow.print();
    }, 400);
  };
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
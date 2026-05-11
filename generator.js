import QRCode from "https://cdn.jsdelivr.net/npm/qrcode@1.5.4/+esm";

let qrReady = false;

// 🎟️ Generar ticket
function generateTicket() {
  const ticketId = generateSecureId();
  if (!ticketId) return;

  const name = document.getElementById("name").value;
  const event = document.getElementById("event").value;
  const type = document.getElementById("type").value;

  // 💰 Precio Dinamicos
let price = "";

if (type === "Preventa") {
  price = "$0 MXN";
} else if (type === "General") {
  price = "$100 MXN";
} else if (type === "VIP") {
  price = "$200 MXN";
}

  if (!name || !event) {
    alert("Faltan datos");
    return;
  }

  const ticket = {
    id: ticketId,
    name,
    event,
    type,
    price,
    issuedAt: Date.now(),
  };

const qrCanvas = document.getElementById("qrCanvas");

// 🔐 FORZAR DATA SEGURA (evita llamadas / interpretaciones raras)
const qrData = "CPASS|" + btoa(JSON.stringify(ticket));

qrReady = false;

QRCode.toCanvas(
  qrCanvas,
  qrData,
  {
    errorCorrectionLevel: "H",
    width: 400,
    margin: 2
  },
  function (error) {
  if (error) {
    console.error("❌ Error generando QR:", error);
    return;
  }

  const ctx = qrCanvas.getContext("2d");

  // 🔥 SUAVIZADO (CLAVE para evitar pixelado)
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";

  const logo = new Image();
  logo.src = "COSMICPASS.png";

  /*logo.onload = () => {
    // 🔥 tamaño proporcional (no fijo)
    const size = qrCanvas.width * 0.22;
    const x = (qrCanvas.width - size) / 2;
    const y = (qrCanvas.height - size) / 2;

    // ⚪ fondo blanco circular limpio
    ctx.beginPath();
    ctx.arc(qrCanvas.width / 2, qrCanvas.height / 2, size / 1.8, 0, Math.PI * 2);
    ctx.fillStyle = "#fff";
    ctx.fill();

    // 🔵 recorte circular (logo redondo)
    ctx.save();
    ctx.beginPath();
    ctx.arc(qrCanvas.width / 2, qrCanvas.height / 2, size / 2, 0, Math.PI * 2);
    ctx.clip();

    ctx.drawImage(logo, x, y, size, size);

    ctx.restore();
  };*/

  logo.onload = () => {
  // 🔥 tamaño proporcional
  const size = qrCanvas.width * 0.22;
  const x = (qrCanvas.width - size) / 2;
  const y = (qrCanvas.height - size) / 2;

  // ⚪ fondo blanco circular limpio
  ctx.beginPath();
  ctx.arc(qrCanvas.width / 2, qrCanvas.height / 2, size / 1.8, 0, Math.PI * 2);
  ctx.fillStyle = "#fff";
  ctx.fill();

  // 🔵 recorte circular
  ctx.save();
  ctx.beginPath();
  ctx.arc(qrCanvas.width / 2, qrCanvas.height / 2, size / 2, 0, Math.PI * 2);
  ctx.clip();

  ctx.drawImage(logo, x, y, size, size);

  ctx.restore();

  // ✅ QR COMPLETAMENTE LISTO
  qrReady = true;
  console.log("✅ QR PRO listo");
};
}
);

// 🔥 guardar ticket (para PDF / validación)
qrCanvas.dataset.ticket = JSON.stringify(ticket);

  // 🎨 UI
  document.getElementById("ticketCard").classList.remove("hidden");
  document.getElementById("eventName").innerText = event;
  document.getElementById("ticketName").innerText = name;
  document.getElementById("ticketType").innerText = type;
  document.getElementById("ticketDate").innerText = "8 de mayo de 2026";
  document.getElementById("ticketIdText").innerText = ticketId;
}
// 📥 Descargar QR
function downloadQR() {
  const canvas = document.getElementById("qrCanvas");
  const link = document.createElement("a");
  link.download = "ticket.png";
  link.href = canvas.toDataURL("image/png");
  link.click();
}

// 🧠 Convertir canvas a imagen (para PDF)
function preparePrint() {
  const canvas = document.getElementById("qrCanvas");

  const img = document.createElement("img");
  img.src = canvas.toDataURL("image/png");
  img.style.width = "400px";

  const qrBox = document.querySelector(".ticket-right");

  qrBox.innerHTML = "";
  qrBox.appendChild(img);
}

function generateSecureId() {
  const array = new Uint8Array(12)
  crypto.getRandomValues(array);

  const randomPart = Array.from(array)
    .map(b => b.toString(16).padStart(2, "0"))
    .join("")
    .toUpperCase();

  return `NYX-${randomPart}`;
}

// 🖨️ Exportar PDF limpio
function printTicket() {

  if (!qrReady) {
    alert("Espera un momento, el QR aún se está generando...");
    return;
  }

  const canvas = document.getElementById("qrCanvas");

  if (!canvas) {
    alert("No hay QR generado");
    return;
  }

  const qrImage = canvas.toDataURL("image/png");
const ticketData = JSON.parse(canvas.dataset.ticket || "{}");

if (!ticketData.id) {
  alert("No hay ticket generado");
  return;
}

const name = ticketData.name;
const type = ticketData.type;
const price = ticketData.price; 
  const win = window.open("", "", "width=800,height=600");
  
 

  win.document.write(`
    <html>
      <head>
        <title>Ticket</title>
        <style>
          body {
            margin: 0;
            padding: 20px;
            font-family: sans-serif;
          }

          .ticket {
            max-width: 650px;
            margin: auto;
            border: 1px solid #ddd;
            border-radius: 16px;
            overflow: hidden;
          }

          .header {
            padding: 20px;
            border-bottom: 1px solid #eee;
          }

          .body {
            display: flex;
            gap: 20px;
            padding: 20px;
          }

          .left {
            flex: 1;
          }

          .qr {
            width: 200px;
            background: #f3f4f6;
            padding: 10px;
            border-radius: 12px;
            display: flex;
            align-items: center;
            justify-content: center;
          }

          .qr img {
            width: 100%;
            max-width: 400px;
          }

          .label {
            font-size: 12px;
            color: #777;
          }

          .value {
            font-weight: 600;
            margin-bottom: 10px;
          }

          .warning {
            background: #fff3f3;
            padding: 15px;
            font-size: 13px;
            color: #a33;
          }
        </style>
      </head>

      <body>

        <div class="ticket">

          <div class="header" style="display:flex; justify-content:space-between; align-items:center;">
  
  <div>
    <h2 style="margin:0;">NYXAR</h2>
    <p style="font-size:12px;color:#666;margin:0;">Boleto válido para 1 persona</p>
  </div>

  <img src="COSMICPASS.png" style="width:60px;" />

</div>

          <div class="body">

            <div class="left">
              <p class="label">Organizad@dor</p>
              <p class="value">Noir Bookings MX</p>

              <p class="label">Cliente</p>
              <p class="value">${name}</p>

              <p class="label">Precio</p>
              <p class="value">${price}</p>

              <p class="label">Fecha</p>
              <p class="value">8 de mayo de 2026</p>

              <p class="label">Tipo</p>
              <p class="value">${type}</p>

              <p class="label">Ubicación</p>
              <p class="value">Ciudad de México</p>

              <p class="label">Zona</p>
              <p class="value">Centro Histórico</p>

              <p class="label">Ticket ID</p>
              <p class="value" style="font-size:12px; word-break:break-all;">
                ${ticketData.id}
              </p>
              
            </div>

            <div class="qr">
              <img src="${qrImage}" />
            </div>

          </div>

          <div class="warning">
            ⚠️ No compartas este QR. Puede ser usado por alguien más.
          </div>

        </div>

      </body>
    </html>
  `);

win.document.close();

win.onload = () => {
  setTimeout(() => {
    win.focus();
    win.print();
  }, 500);
};
}

// 🚀 INIT
document.addEventListener("DOMContentLoaded", () => {
  document
    .getElementById("generateBtn")
    .addEventListener("click", generateTicket);
});

// 👇 importante
window.printTicket = printTicket;
window.downloadQR = downloadQR;
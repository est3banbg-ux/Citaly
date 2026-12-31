// La portada importa este módulo al elegir el primer rubro. /para/ ya trae el suyo.
const portada = document.getElementById("carro");
const cierre = document.getElementById("cierre");
const fijo = portada.dataset.foto;
const movil = matchMedia("(max-width:760px)");
const descripciones = {
  barberia: "Un barbero perfila el corte de un cliente en el sillón de cuero negro.",
  salon: "Una estilista peina a una clienta frente al espejo del salón.",
  unas: "Una manicurista aplica esmalte a una clienta en la mesa de manicura.",
  spa: "Una terapeuta da un masaje en las sienes a una clienta en la camilla.",
  consultorio: "Una médica le toma la presión a una paciente en el consultorio.",
  tatuajes: "Un tatuador trabaja en el antebrazo de un cliente en el sillón.",
  mascotas: "Una peluquera canina cepilla a un perro en la mesa de grooming."
};

// Mantener la segunda fila bajo el dedo si la foto cambia la altura de la portada.
function mostrar(listas, yAlElegir) {
  const fila = document.getElementById("rub2");
  const y = fila && fila.getBoundingClientRect().top;
  const antes = window.scrollY;
  portada.classList.toggle("con-fotos", listas);
  cierre.classList.toggle("con-fotos", listas);
  // El texto puede cambiar scrollY sin mover la fila. Si la fila ya se desplazó,
  // respetar ese gesto y deshacer solo el anclaje automático causado por estas fotos.
  if (fila && yAlElegir != null && Math.abs(y - yAlElegir) > 1) {
    if (window.scrollY !== antes) window.scrollTo({ top: antes, behavior: "instant" });
    return;
  }
  if (fila && y >= -fila.offsetHeight && y < innerHeight && portada.getBoundingClientRect().top < 0) {
    const salto = fila.getBoundingClientRect().top - y;
    if (salto) window.scrollBy({ top: salto, behavior: "instant" });
  }
}

let turno = 0;
let pareja = "";
function actualizar(porGiro = false) {
  const fila = document.getElementById("rub2");
  const yAlElegir = fila && !porGiro ? fila.dataset.yAlElegir : null;
  const clave = fijo || document.querySelector("#rub1 .chip[aria-pressed=true]").dataset.rb;
  const nombre = clave === "salud" ? "consultorio" : clave;
  // Un segundo toque no debe borrar una foto visible ni reiniciar su descarga.
  const resolucion = movil.matches ? "-m" : "";
  const solicitada = nombre + resolucion;
  if (pareja === solicitada) return;
  pareja = solicitada;
  const id = ++turno;
  const viva = portada.querySelector(".arte.viva");
  const opaca = portada.querySelector(".arte.opaca");

  // Ninguna foto del rubro anterior debe sobrevivir mientras llega la nueva pareja.
  mostrar(false);
  for (const bloque of [portada, cierre]) {
    bloque.querySelectorAll(".escena").forEach(img => img.remove());
  }
  viva.setAttribute("aria-hidden", "true");
  if (!fijo) {
    cierre.querySelectorAll(".arte").forEach(el => el.remove());
    cierre.classList.toggle("rb", nombre !== "carros");
    if (nombre === "carros") return;
    cierre.style.setProperty("--rl", portada.style.getPropertyValue("--rl"));
    cierre.querySelector(".fondo").prepend(opaca.cloneNode(true));
    cierre.querySelector("#brillo").append(viva.cloneNode(true));
  }

  // Elegir una sola resolución. Al rotar el teléfono se invalida la carga anterior.
  function foto(sufijo, alt) {
    const img = new Image();
    img.className = "escena";
    img.alt = alt;
    img.src = "/img/venta/" + nombre + sufijo + resolucion + ".webp";
    return img;
  }
  const color = foto("", descripciones[nombre]);
  const mate = foto("-opaco", "");
  Promise.all([color.decode(), mate.decode()]).then(() => {
    if (id !== turno) return;
    viva.removeAttribute("aria-hidden");
    viva.append(color);
    opaca.append(mate);
    const copia = color.cloneNode();
    copia.alt = "";
    cierre.querySelector(".arte.viva").append(copia);
    cierre.querySelector(".arte.opaca").append(mate.cloneNode());
    mostrar(true, yAlElegir);
  }).catch(() => {
    // Mantener los dibujos y permitir otro intento al recuperar la conexión.
    if (id === turno) pareja = "";
  });
}

function hayEstilos() {
  return getComputedStyle(document.documentElement).getPropertyValue("--fotos-rubro").trim() === "1";
}

function iniciar() {
  if (!hayEstilos()) return;
  movil.addEventListener("change", () => actualizar(true));
  actualizar();
  if (!fijo) {
    // rubro() ya actualizó ambas filas, incluso al elegir con el teclado.
    document.addEventListener("click", e => {
      if (e.target.closest(".chip[data-rb]")) actualizar();
    });
  }
}

if (!fijo) {
  const estilos = document.createElement("link");
  estilos.rel = "stylesheet";
  estilos.href = "/fotos-rubro.css";
  estilos.onload = iniciar;
  document.head.append(estilos);
} else {
  // En la página propia del rubro el enlace lo emite el generador.
  // Sin CSS se conservan los dibujos, sin superponer imágenes sin formato.
  const estilos = document.querySelector('link[rel="stylesheet"][href="/fotos-rubro.css"]');
  if (hayEstilos()) iniciar();
  else if (estilos) estilos.addEventListener("load", iniciar, {once: true});
}

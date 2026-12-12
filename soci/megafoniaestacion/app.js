document.addEventListener("DOMContentLoaded", () => {
    // Estado actual de las selecciones (null si no hay nada marcado)
    const seleccion = {
        destino: null,
        salida: null,
        via: null
    };

    let audioActual = null;
    let reproduciendo = false;
    let cancelarSecuencia = false;

    const gridDestino = document.getElementById("grid-destino");
    const gridSalida = document.getElementById("grid-salida");
    const gridVia = document.getElementById("grid-via");

    const btnPlay = document.getElementById("btn-play");
    const btnStop = document.getElementById("btn-stop");
    const btnReset = document.getElementById("btn-reset");
    const estadoBarra = document.getElementById("estado-barra");

    // Función para crear los botones de cada sección
    function renderizarSeccion(listaItems, contenedor, categoria) {
        contenedor.innerHTML = "";

        listaItems.forEach((item) => {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "btn-opcion";
            btn.textContent = item.texto;

            btn.addEventListener("click", () => {
                if (reproduciendo) return; // Evita cambiar botones mientras suena

                const yaEstabaSeleccionado = btn.classList.contains("seleccionado");

                // Quitamos la selección de todos los botones de esta misma sección
                contenedor.querySelectorAll(".btn-opcion").forEach(b => b.classList.remove("seleccionado"));

                if (yaEstabaSeleccionado) {
                    // Si vuelves a tocar el mismo botón, se desmarca (sección vacía)
                    seleccion[categoria] = null;
                } else {
                    // Marcamos el nuevo botón como pulsado
                    btn.classList.add("seleccionado");
                    seleccion[categoria] = {
                        audio: item.audio,
                        elementoBtn: btn,
                        texto: item.texto
                    };
                }
            });

            contenedor.appendChild(btn);
        });
    }

    // Inicializamos las 3 secciones desde config.js
    renderizarSeccion(CONFIG_MEGAFONIA.destinos, gridDestino, "destino");
    renderizarSeccion(CONFIG_MEGAFONIA.salidas, gridSalida, "salida");
    renderizarSeccion(CONFIG_MEGAFONIA.vias, gridVia, "via");

    // Reproduce un único archivo de audio y espera a que termine
    function reproducirAudioIndividual(itemSeleccionado) {
        return new Promise((resolve) => {
            if (cancelarSecuencia) {
                resolve();
                return;
            }

            itemSeleccionado.elementoBtn.classList.add("reproduciendo-ahora");
            actualizarEstado(`Sonando: ${itemSeleccionado.texto}`, true);

            audioActual = new Audio(itemSeleccionado.audio);

            const finalizar = () => {
                itemSeleccionado.elementoBtn.classList.remove("reproduciendo-ahora");
                resolve();
            };

            audioActual.addEventListener("ended", finalizar, { once: true });
            audioActual.addEventListener("error", () => {
                console.warn(`No se encontró el archivo: ${itemSeleccionado.audio}`);
                finalizar(); // Si falta un archivo, salta al siguiente sin bloquearse
            }, { once: true });

            audioActual.play().catch((err) => {
                console.error("Error al reproducir:", err);
                finalizar();
            });
        });
    }

    // Ejecuta la secuencia: 1. Destino -> 2. Salida -> 3. Vía
    async function iniciarSecuencia() {
        // Filtramos solo las secciones que tienen algo seleccionado (salta las vacías)
        const cola = [seleccion.destino, seleccion.salida, seleccion.via].filter(item => item !== null);

        if (cola.length === 0) {
            actualizarEstado("Selecciona al menos una opción", false);
            return;
        }

        reproduciendo = true;
        cancelarSecuencia = false;
        btnPlay.disabled = true;
        btnReset.disabled = true;
        btnStop.disabled = false;

        for (const item of cola) {
            if (cancelarSecuencia) break;
            await reproducirAudioIndividual(item);
        }

        detenerTodo();
    }

    // Corta el audio actual y restablece controles
    function detenerTodo() {
        cancelarSecuencia = true;
        if (audioActual) {
            audioActual.pause();
            audioActual.currentTime = 0;
            audioActual = null;
        }

        document.querySelectorAll(".reproduciendo-ahora").forEach(b => b.classList.remove("reproduciendo-ahora"));

        reproduciendo = false;
        btnPlay.disabled = false;
        btnReset.disabled = false;
        btnStop.disabled = true;
        actualizarEstado("Listo para anunciar", false);
    }

    // Reinicia todas las selecciones rápidas
    function reiniciarSelecciones() {
        if (reproduciendo) detenerTodo();

        seleccion.destino = null;
        seleccion.salida = null;
        seleccion.via = null;

        document.querySelectorAll(".btn-opcion").forEach(b => b.classList.remove("seleccionado"));
        actualizarEstado("Selección borrada", false);
    }

    function actualizarEstado(mensaje, activo) {
        estadoBarra.textContent = mensaje;
        estadoBarra.className = activo ? "estado-sonando" : "estado-idle";
    }

    // Eventos de los botones inferiores
    btnPlay.addEventListener("click", iniciarSecuencia);
    btnStop.addEventListener("click", detenerTodo);
    btnReset.addEventListener("click", reiniciarSelecciones);
});

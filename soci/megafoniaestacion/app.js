document.addEventListener("DOMContentLoaded", () => {
    const seleccion = {
        destino: null,
        salida: null,
        via: null
    };

    // Margen en segundos recortado al final de cada pista para encadenar más rápido
    const MARGEN_FINAL_SEGUNDOS = 0.50;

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

    function renderizarSeccion(listaItems, contenedor, categoria) {
        contenedor.innerHTML = "";

        listaItems.forEach((item) => {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "btn-opcion";
            btn.textContent = item.texto;

            btn.addEventListener("click", () => {
                if (reproduciendo) return;

                const yaEstabaSeleccionado = btn.classList.contains("seleccionado");

                contenedor.querySelectorAll(".btn-opcion").forEach(b => b.classList.remove("seleccionado"));

                if (yaEstabaSeleccionado) {
                    seleccion[categoria] = null;
                } else {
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

    renderizarSeccion(CONFIG_MEGAFONIA.destinos, gridDestino, "destino");
    renderizarSeccion(CONFIG_MEGAFONIA.salidas, gridSalida, "salida");
    renderizarSeccion(CONFIG_MEGAFONIA.vias, gridVia, "via");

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

            const onTimeUpdate = () => {
                if (
                    audioActual &&
                    audioActual.duration > MARGEN_FINAL_SEGUNDOS &&
                    audioActual.currentTime >= audioActual.duration - MARGEN_FINAL_SEGUNDOS
                ) {
                    audioActual.removeEventListener("timeupdate", onTimeUpdate);
                    audioActual.pause();
                    finalizar();
                }
            };

            audioActual.addEventListener("timeupdate", onTimeUpdate);
            audioActual.addEventListener("ended", () => {
                audioActual.removeEventListener("timeupdate", onTimeUpdate);
                finalizar();
            }, { once: true });
            audioActual.addEventListener("error", () => {
                audioActual.removeEventListener("timeupdate", onTimeUpdate);
                console.warn(`No se encontró el archivo: ${itemSeleccionado.audio}`);
                finalizar();
            }, { once: true });

            audioActual.play().catch((err) => {
                audioActual.removeEventListener("timeupdate", onTimeUpdate);
                console.error("Error al reproducir:", err);
                finalizar();
            });
        });
    }

    async function iniciarSecuencia() {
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

    btnPlay.addEventListener("click", iniciarSecuencia);
    btnStop.addEventListener("click", detenerTodo);
    btnReset.addEventListener("click", reiniciarSelecciones);
});

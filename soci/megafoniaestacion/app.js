document.addEventListener("DOMContentLoaded", () => {
    const seleccion = {
        destino: null,
        salida: null,
        via: null,
        normas: null
    };

    const MARGEN_FINAL_SEGUNDOS = 0.70;

    let audioActual = null;
    let reproduciendo = false;
    let cancelarSecuencia = false;
    let audioCtx = null;
    let keepAliveSource = null;

    const gridDestino = document.getElementById("grid-destino");
    const gridSalida = document.getElementById("grid-salida");
    const gridVia = document.getElementById("grid-via");
    const gridNormas = document.getElementById("grid-normas");

    const btnPlay = document.getElementById("btn-play");
    const btnStop = document.getElementById("btn-stop");
    const btnReset = document.getElementById("btn-reset");
    const estadoBarra = document.getElementById("estado-barra");

    function prepararFocoAudio() {
        try {
            const AudioContextClass = window.AudioContext || window.webkitAudioContext;
            if (!AudioContextClass) return;

            if (!audioCtx) {
                audioCtx = new AudioContextClass();
            }
            if (audioCtx.state === "suspended") {
                audioCtx.resume();
            }

            if (!keepAliveSource) {
                const buffer = audioCtx.createBuffer(1, audioCtx.sampleRate, audioCtx.sampleRate);
                const source = audioCtx.createBufferSource();
                source.buffer = buffer;
                source.loop = true;

                const gain = audioCtx.createGain();
                gain.gain.value = 0.0001;

                source.connect(gain);
                gain.connect(audioCtx.destination);
                source.start();
                keepAliveSource = source;
            }
        } catch (_) {}
    }

    function liberarFocoAudio() {
        try {
            if (keepAliveSource) {
                keepAliveSource.stop();
                keepAliveSource.disconnect();
                keepAliveSource = null;
            }
        } catch (_) {}
    }

    function actualizarMediaSession(activo, titulo = "Megafonía") {
        if (!("mediaSession" in navigator)) return;

        try {
            if (activo) {
                navigator.mediaSession.metadata = new MediaMetadata({
                    title: titulo,
                    artist: "Consola de Megafonía",
                    album: "Anuncios"
                });
                navigator.mediaSession.playbackState = "playing";
            } else {
                navigator.mediaSession.playbackState = "paused";
            }
        } catch (_) {}
    }

    function solicitarReanudarMusica() {
        if (CONFIG_MEGAFONIA.intentarReanudarMusica === false) return;

        const retardo = typeof CONFIG_MEGAFONIA.retardoReanudarMs === "number"
            ? CONFIG_MEGAFONIA.retardoReanudarMs
            : 450;

        setTimeout(() => {
            if (reproduciendo) return;
            try {
                if ("mediaSession" in navigator && typeof navigator.mediaSession.setActionHandler === "function") {
                    navigator.mediaSession.playbackState = "none";
                }
                const pulso = new Audio();
                pulso.volume = 0.01;
                pulso.play().then(() => {
                    pulso.pause();
                }).catch(() => {});
            } catch (_) {}
        }, retardo);
    }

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
    renderizarSeccion(CONFIG_MEGAFONIA.normas, gridNormas, "normas");

    function reproducirAudioIndividual(itemSeleccionado) {
        return new Promise((resolve) => {
            if (cancelarSecuencia) {
                resolve();
                return;
            }

            itemSeleccionado.elementoBtn.classList.add("reproduciendo-ahora");
            actualizarEstado(`Sonando: ${itemSeleccionado.texto}`, true);
            actualizarMediaSession(true, itemSeleccionado.texto);

            audioActual = new Audio(itemSeleccionado.audio);
            audioActual.playsInline = true;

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
        const cola = [
            seleccion.destino,
            seleccion.salida,
            seleccion.via,
            seleccion.normas
        ].filter(item => item !== null);

        if (cola.length === 0) {
            actualizarEstado("Selecciona al menos una opción", false);
            return;
        }

        prepararFocoAudio();

        reproduciendo = true;
        cancelarSecuencia = false;
        btnPlay.disabled = true;
        btnReset.disabled = true;
        btnStop.disabled = false;

        for (const item of cola) {
            if (cancelarSecuencia) break;
            await reproducirAudioIndividual(item);
        }

        detenerTodo(true);
    }

    function detenerTodo(reanudarMusicaAlTerminar = false) {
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
        actualizarMediaSession(false);
        liberarFocoAudio();

        if (reanudarMusicaAlTerminar) {
            solicitarReanudarMusica();
        }
    }

    function reiniciarSelecciones() {
        if (reproduciendo) detenerTodo(false);

        seleccion.destino = null;
        seleccion.salida = null;
        seleccion.via = null;
        seleccion.normas = null;

        document.querySelectorAll(".btn-opcion").forEach(b => b.classList.remove("seleccionado"));
        actualizarEstado("Selección borrada", false);
    }

    function actualizarEstado(mensaje, activo) {
        estadoBarra.textContent = mensaje;
        estadoBarra.className = activo ? "estado-sonando" : "estado-idle";
    }

    btnPlay.addEventListener("click", iniciarSecuencia);
    btnStop.addEventListener("click", () => detenerTodo(true));
    btnReset.addEventListener("click", reiniciarSelecciones);
});

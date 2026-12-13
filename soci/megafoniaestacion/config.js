const CONFIG_MEGAFONIA = {
    retardoReanudarMs: 450,
    intentarReanudarMusica: true,

    destinos: [
        { texto: "Centre Cultural", audio: "audios/destino/centre-cultural.mp3" },
        { texto: "Carrer Major", audio: "audios/destino/carrer-major.mp3" },
        { texto: "Bacarisses", audio: "audios/destino/bacarisses.mp3" }
        // Añade aquí los siguientes destinos (hasta 15 o los que necesites):
        // { texto: "Estació Nord", audio: "audios/destino/estacio-nord.mp3" },
    ],
    salidas: [
        { texto: "1 minuto", audio: "audios/salida/1-minuto.mp3" },
        { texto: "Está a punto de salir", audio: "audios/salida/punto-salir.mp3" }
    ],
    vias: [
        { texto: "Vía 1", audio: "audios/via/via-1.mp3" },
        { texto: "Vía 2", audio: "audios/via/via-2.mp3" }
    ],
    normas: [
        { texto: "Normas", audio: "audios/normas/normas.mp3" }
    ]
};

function extrairIdVideoYouTube(link) {
    let urlTexto = String(link || "").trim();

    if (urlTexto == "") {
        return "";
    }

    try {
        let url = new URL(urlTexto);
        let host = String(url.hostname || "").toLowerCase();
        let caminho = String(url.pathname || "");

        if (host.includes("youtu.be")) {
            let partes = caminho.split("/");
            let idCurto = partes[1] || "";
            if (idCurto != "") {
                return idCurto;
            }
        }

        if (host.includes("youtube.com")) {
            let idQuery = url.searchParams.get("v");
            if (idQuery) {
                return idQuery;
            }

            if (caminho.startsWith("/embed/")) {
                return caminho.replace("/embed/", "").split("/")[0];
            }

            if (caminho.startsWith("/shorts/")) {
                return caminho.replace("/shorts/", "").split("/")[0];
            }
        }
    } catch (erroUrl) {
        // fallback por regex para links fora do padrão URL válido
    }

    let regex = /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/;
    let resultado = urlTexto.match(regex);
    if (resultado && resultado[1]) {
        return resultado[1];
    }

    return "";
}

function montarTrackPlayer(track) {
    let link = String(track.link || "").trim();
    let idVideo = extrairIdVideoYouTube(link);

    return {
        idTrack: Number(track.id_track || track.idTrack || 0),
        nomeTrack: String(track.nome_track || track.nomeTrack || "Track sem nome"),
        nomeProdutor: String(track.nome_produtor || track.nomeProdutor || "Produtor não informado"),
        link: link,
        videoId: idVideo,
        thumbnail: idVideo ? "https://img.youtube.com/vi/" + idVideo + "/hqdefault.jpg" : ""
    };
}

function enviarComandoPlayer(acao, payload) {
    if (window.parent && window.parent !== window) {
        window.parent.postMessage({
            source: "trackvault-player",
            action: acao,
            payload: payload
        }, window.location.origin);
        return true;
    }

    alert("Abra pelo app principal para usar o player fixo.");
    return false;
}

function tocarTrackNoPlayer(track) {
    let trackPlayer = montarTrackPlayer(track);

    if (!trackPlayer.videoId) {
        alert("Link do YouTube inválido para reprodução.");
        return;
    }

    enviarComandoPlayer("PLAY_TRACK", trackPlayer);
}

function adicionarTrackNaFila(track) {
    let trackPlayer = montarTrackPlayer(track);

    if (!trackPlayer.videoId) {
        alert("Link do YouTube inválido para fila.");
        return;
    }

    enviarComandoPlayer("ADD_TO_QUEUE", trackPlayer);
}

function tocarListaNoPlayer(listaTracks, indiceInicial) {
    let fila = [];
    let i = 0;

    while (i < listaTracks.length) {
        let trackPlayer = montarTrackPlayer(listaTracks[i]);
        if (trackPlayer.videoId) {
            fila.push(trackPlayer);
        }
        i++;
    }

    if (fila.length == 0) {
        alert("Nenhuma track válida para tocar nessa seleção.");
        return;
    }

    enviarComandoPlayer("PLAY_LIST", {
        queue: fila,
        index: Number(indiceInicial || 0)
    });
}

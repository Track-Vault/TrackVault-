let ytPlayer;
let filaPlayer = [];
let indiceAtual = -1;
let progressoTimer;
let registrouAcessoTrackAtual = false;

function iniciarAppShell() {
    let email = sessionStorage.EMAIL_USUARIO;
    let nome = sessionStorage.NOME_USUARIO;

    if (!email || !nome) {
        window.location = "./login.html";
        return;
    }

    carregarPaginaInicialNoFrame();
    inicializarYouTubeApi();
    ajustarVolume(70);
    window.addEventListener("message", receberComandoDoFrame);
}

function carregarPaginaInicialNoFrame() {
    let parametros = new URLSearchParams(window.location.search);
    let pagina = parametros.get("page");
    let srcDestino = "./interacao.html";

    if (pagina == "dashboard") {
        srcDestino = "./dashboard/dashboard.html";
    }

    if (pagina == "index") {
        srcDestino = "./index.html";
    }

    frame_app.src = srcDestino;
}

function inicializarYouTubeApi() {
    let script = document.createElement("script");
    script.src = "https://www.youtube.com/iframe_api";
    document.head.appendChild(script);
}

function onYouTubeIframeAPIReady() {
    ytPlayer = new YT.Player("youtube-player", {
        width: "0",
        height: "0",
        events: {
            onReady: function () {
                atualizarTextoFila();
            },
            onStateChange: aoMudarEstadoPlayer
        }
    });
}

function receberComandoDoFrame(evento) {
    if (evento.origin !== window.location.origin) {
        return;
    }

    let dados = evento.data || {};

    if (dados.source != "trackvault-player") {
        return;
    }

    if (dados.action == "PLAY_TRACK") {
        filaPlayer = [dados.payload];
        indiceAtual = 0;
        tocarTrackAtual();
        return;
    }

    if (dados.action == "ADD_TO_QUEUE") {
        filaPlayer.push(dados.payload);
        atualizarTextoFila();
        return;
    }

    if (dados.action == "PLAY_LIST") {
        let payload = dados.payload || {};
        filaPlayer = payload.queue || [];
        indiceAtual = Number(payload.index || 0);

        if (indiceAtual < 0 || indiceAtual >= filaPlayer.length) {
            indiceAtual = 0;
        }

        tocarTrackAtual();
    }
}

function tocarTrackAtual() {
    if (!ytPlayer || !filaPlayer[indiceAtual]) {
        return;
    }

    let track = filaPlayer[indiceAtual];

    if (!track.videoId) {
        return;
    }

    registrouAcessoTrackAtual = false;
    ytPlayer.loadVideoById(track.videoId);

    player_titulo.innerHTML = limparTexto(track.nomeTrack || "Track sem nome");
    player_produtor.innerHTML = limparTexto(track.nomeProdutor || "Produtor não informado");
    player_capa.src = track.thumbnail || "./assets/logo.png";
    atualizarTextoFila();
}

function tocarProxima() {
    if (filaPlayer.length == 0) {
        return;
    }

    indiceAtual++;
    if (indiceAtual >= filaPlayer.length) {
        indiceAtual = 0;
    }

    tocarTrackAtual();
}

function tocarAnterior() {
    if (filaPlayer.length == 0) {
        return;
    }

    indiceAtual--;
    if (indiceAtual < 0) {
        indiceAtual = filaPlayer.length - 1;
    }

    tocarTrackAtual();
}

function alternarPlayPause() {
    if (!ytPlayer) {
        return;
    }

    let estado = ytPlayer.getPlayerState();
    if (estado == YT.PlayerState.PLAYING) {
        ytPlayer.pauseVideo();
    } else {
        ytPlayer.playVideo();
    }
}

function aoMudarEstadoPlayer(evento) {
    if (!ytPlayer) {
        return;
    }

    if (evento.data == YT.PlayerState.PLAYING) {
        botao_play_pause.innerHTML = "⏸";
        iniciarAtualizacaoProgresso();
        registrarAcessoSeNecessario();
    }

    if (evento.data == YT.PlayerState.PAUSED) {
        botao_play_pause.innerHTML = "▶";
    }

    if (evento.data == YT.PlayerState.ENDED) {
        botao_play_pause.innerHTML = "▶";
        tocarProxima();
    }
}

function iniciarAtualizacaoProgresso() {
    if (progressoTimer) {
        clearInterval(progressoTimer);
    }

    progressoTimer = setInterval(function () {
        if (!ytPlayer || typeof ytPlayer.getCurrentTime != "function") {
            return;
        }

        let atual = Number(ytPlayer.getCurrentTime() || 0);
        let total = Number(ytPlayer.getDuration() || 0);

        tempo_atual.innerHTML = formatarTempo(atual);
        tempo_total.innerHTML = formatarTempo(total);

        if (total > 0) {
            barra_progresso.value = (atual / total) * 100;
        }
    }, 500);
}

function buscarProgresso(valorBarra) {
    if (!ytPlayer || typeof ytPlayer.getDuration != "function") {
        return;
    }

    let total = Number(ytPlayer.getDuration() || 0);
    let segundos = (Number(valorBarra) / 100) * total;
    ytPlayer.seekTo(segundos, true);
}

function ajustarVolume(valor) {
    if (ytPlayer && typeof ytPlayer.setVolume == "function") {
        ytPlayer.setVolume(Number(valor));
    }
}

function registrarAcessoSeNecessario() {
    if (registrouAcessoTrackAtual) {
        return;
    }

    let track = filaPlayer[indiceAtual];
    let idTrack = Number(track && track.idTrack);
    let idUsuario = Number(sessionStorage.ID_USUARIO);

    if (idTrack <= 0 || idUsuario <= 0) {
        return;
    }

    registrouAcessoTrackAtual = true;

    fetch("/painel/acessar/" + idTrack, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idUsuarioServer: idUsuario })
    });
}

function atualizarTextoFila() {
    texto_fila.innerHTML = "Fila: " + filaPlayer.length;
}

function formatarTempo(segundos) {
    let totalSeg = Math.floor(Number(segundos || 0));
    let min = Math.floor(totalSeg / 60);
    let seg = totalSeg % 60;
    let segTexto = seg < 10 ? "0" + seg : String(seg);
    let minTexto = min < 10 ? "0" + min : String(min);
    return minTexto + ":" + segTexto;
}

function limparTexto(texto) {
    return String(texto)
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;");
}

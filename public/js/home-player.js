const homePlayerEstado = {
  faixas: [],
  indiceAtual: -1,
  player: null,
  tocando: false,
  timerProgresso: null,
  apiPromise: null,
  apiCarregada: false
};

document.addEventListener("DOMContentLoaded", () => {
  iniciarHomePlayer();
});

function iniciarHomePlayer() {
  montarFaixasDaHome();
  conectarEventosCards();
  conectarControlesMiniPlayer();
}

function montarFaixasDaHome() {
  const cards = document.querySelectorAll(".secao-ouca-agora .card-ouca");

  homePlayerEstado.faixas = Array.from(cards).map((card, index) => {
    const titulo = card.dataset.trackTitle || "Track sem nome";
    const produtor = card.dataset.trackProducer || "Produtor não informado";
    const link = card.dataset.trackLink || "";
    const baseTrack = {
      idTrack: index + 1,
      nomeTrack: titulo,
      nomeProdutor: produtor,
      link
    };
    return montarTrackPlayer(baseTrack);
  });
}

function conectarEventosCards() {
  const cards = document.querySelectorAll(".secao-ouca-agora .card-ouca");

  cards.forEach((card, index) => {
    card.addEventListener("click", (event) => {
      if (event.target.closest(".ouca-agora-link")) {
        return;
      }
      tocarFaixaDaFila(index);
    });

    card.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        tocarFaixaDaFila(index);
      }
    });

    const botaoPlay = card.querySelector(".botao-play-card");
    if (botaoPlay) {
      botaoPlay.addEventListener("click", (event) => {
        event.stopPropagation();
        tocarFaixaDaFila(index);
      });
    }
  });
}

function conectarControlesMiniPlayer() {
  home_btn_prev.addEventListener("click", tocarFaixaAnterior);
  home_btn_next.addEventListener("click", tocarProximaFaixa);
  home_btn_play.addEventListener("click", alternarPlayPauseHome);

  home_barra_volume.addEventListener("input", (event) => {
    if (homePlayerEstado.player) {
      homePlayerEstado.player.setVolume(Number(event.target.value));
    }
  });

  home_barra_progresso.addEventListener("input", (event) => {
    if (!homePlayerEstado.player) {
      return;
    }

    const duracao = Number(homePlayerEstado.player.getDuration() || 0);
    const segundos = (Number(event.target.value) / 100) * duracao;
    homePlayerEstado.player.seekTo(segundos, true);
  });
}

async function tocarFaixaDaFila(indice) {
  if (indice < 0 || indice >= homePlayerEstado.faixas.length) {
    return;
  }

  const faixa = homePlayerEstado.faixas[indice];
  if (!faixa.videoId) {
    alert("Faixa com link do YouTube inválido.");
    return;
  }

  await carregarApiYoutubeSobDemanda();

  if (!homePlayerEstado.player) {
    criarPlayerHome();
  }

  homePlayerEstado.indiceAtual = indice;
  atualizarCardAtivo(false);
  homePlayerEstado.player.loadVideoById(faixa.videoId);
  mostrarMiniPlayer();
  atualizarInfoMiniPlayer();
}

function tocarProximaFaixa() {
  if (!homePlayerEstado.faixas.length) {
    return;
  }

  let proximoIndice = homePlayerEstado.indiceAtual + 1;
  if (proximoIndice >= homePlayerEstado.faixas.length) {
    proximoIndice = 0;
  }

  tocarFaixaDaFila(proximoIndice);
}

function tocarFaixaAnterior() {
  if (!homePlayerEstado.faixas.length) {
    return;
  }

  let anteriorIndice = homePlayerEstado.indiceAtual - 1;
  if (anteriorIndice < 0) {
    anteriorIndice = homePlayerEstado.faixas.length - 1;
  }

  tocarFaixaDaFila(anteriorIndice);
}

function alternarPlayPauseHome() {
  if (!homePlayerEstado.player) {
    return;
  }

  const estado = homePlayerEstado.player.getPlayerState();
  if (estado === YT.PlayerState.PLAYING) {
    homePlayerEstado.player.pauseVideo();
  } else {
    homePlayerEstado.player.playVideo();
  }
}

function carregarApiYoutubeSobDemanda() {
  if (homePlayerEstado.apiCarregada || (window.YT && window.YT.Player)) {
    homePlayerEstado.apiCarregada = true;
    return Promise.resolve();
  }

  if (homePlayerEstado.apiPromise) {
    return homePlayerEstado.apiPromise;
  }

  homePlayerEstado.apiPromise = new Promise((resolve) => {
    const callbackAnterior = window.onYouTubeIframeAPIReady;

    window.onYouTubeIframeAPIReady = function () {
      homePlayerEstado.apiCarregada = true;
      if (typeof callbackAnterior === "function") {
        callbackAnterior();
      }
      resolve();
    };

    const script = document.createElement("script");
    script.src = "https://www.youtube.com/iframe_api";
    document.body.appendChild(script);
  });

  return homePlayerEstado.apiPromise;
}

function criarPlayerHome() {
  homePlayerEstado.player = new YT.Player("home_youtube_player", {
    width: "0",
    height: "0",
    events: {
      onStateChange: aoMudarEstadoHomePlayer,
      onReady: () => {
        homePlayerEstado.player.setVolume(Number(home_barra_volume.value));
      }
    }
  });
}

function aoMudarEstadoHomePlayer(event) {
  if (event.data === YT.PlayerState.PLAYING) {
    homePlayerEstado.tocando = true;
    home_btn_play.innerHTML = "⏸";
    atualizarCardAtivo(true);
    iniciarTimerProgresso();
  }

  if (event.data === YT.PlayerState.PAUSED) {
    homePlayerEstado.tocando = false;
    home_btn_play.innerHTML = "▶";
    atualizarCardAtivo(false);
  }

  if (event.data === YT.PlayerState.ENDED) {
    home_btn_play.innerHTML = "▶";
    atualizarCardAtivo(false);
    tocarProximaFaixa();
  }
}

function iniciarTimerProgresso() {
  if (homePlayerEstado.timerProgresso) {
    clearInterval(homePlayerEstado.timerProgresso);
  }

  homePlayerEstado.timerProgresso = setInterval(() => {
    if (!homePlayerEstado.player) {
      return;
    }

    const atual = Number(homePlayerEstado.player.getCurrentTime() || 0);
    const total = Number(homePlayerEstado.player.getDuration() || 0);

    home_tempo_atual.textContent = formatarTempoHome(atual);
    home_tempo_total.textContent = formatarTempoHome(total);

    if (total > 0) {
      home_barra_progresso.value = (atual / total) * 100;
    }
  }, 500);
}

function formatarTempoHome(segundos) {
  const total = Math.floor(Number(segundos || 0));
  const min = Math.floor(total / 60);
  const seg = total % 60;
  return String(min).padStart(2, "0") + ":" + String(seg).padStart(2, "0");
}

function atualizarInfoMiniPlayer() {
  const faixa = homePlayerEstado.faixas[homePlayerEstado.indiceAtual];
  if (!faixa) {
    return;
  }

  home_player_titulo.textContent = faixa.nomeTrack;
  home_player_produtor.textContent = faixa.nomeProdutor;
  home_player_capa.src = faixa.thumbnail || "assets/logo.png";
}

function atualizarCardAtivo(ativo) {
  const cards = document.querySelectorAll(".secao-ouca-agora .card-ouca");
  cards.forEach((card) => card.classList.remove("tocando"));

  if (!ativo) {
    return;
  }

  const cardAtual = cards[homePlayerEstado.indiceAtual];
  if (cardAtual) {
    cardAtual.classList.add("tocando");
  }
}

function mostrarMiniPlayer() {
  home_mini_player.classList.add("ativo");
  document.body.classList.add("com-player-home");
}

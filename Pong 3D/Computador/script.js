
AFRAME.registerComponent('pong', {

    init: function () {

        this.bola = document.querySelector('#bola');
        this.jogador = document.querySelector('#raqueteJogador');
        this.adversario = document.querySelector('#raqueteAdversaria');
        this.mensagem = document.querySelector('#mensagem');

        this.paredes = [
            document.querySelector('#paredeEsquerda'),
            document.querySelector('#paredeDireita'),
            document.querySelector('#paredeFundoJogador'),
            document.querySelector('#paredeFundoIA'),
            document.querySelector('#chao'),
            document.querySelector('#teto')
        ];

        this.API_URL = 'https://projetopong3dvr.onrender.com';

        this.limiteX = 4.75;
        this.limiteYMin = 0.25;
        this.limiteYMax = 5.75;

        this.posicao = { x: 0, y: 3, z: 0 };

        this.velocidade = 5;
        this.velocidadeMaxima = 20;
        this.velocidadeMinima = 1;
        this.fatorAceleracao = 1.10;

        this.tamanhoBola = 0.4;
        this.raioBola = this.tamanhoBola / 2;
        this.tamanhoParedes = 1;

        this.larguraEscudo = 3;
        this.alturaEscudo = 1.8;

        this.sortearDirecao();

        this.teclas = {};

        this.teclaPressionada = (evento) => {

            this.teclas[evento.key] = true;

            if (
                evento.key.toLowerCase() === 'v' &&
                this.estado === 'aguardandoResposta'
            ) {
                this.ouvirConfirmacao();
            }

        };

        this.teclaSolta = (evento) => {
            this.teclas[evento.key] = false;
        };

        window.addEventListener('keydown', this.teclaPressionada);
        window.addEventListener('keyup', this.teclaSolta);

        this.pontosJogador = 0;
        this.pontosIA = 0;
        this.maximoPontos = 3;
        this.rodada = 1;

        this.estado = 'jogando';

        this.velocidadeRaquete = 12;

        this.posicaoJogador = { x: 0, y: 3 };

        this.velocidadeIA = 7;
        this.posicaoIA = { x: 0, y: 3 };

        this.tempoReacaoIA = 0;
        this.contadorReacaoIA = 0;

        this.bufferIA = 0;
        this.aumentoBufferIA = 0.04;
        this.bufferMaximoIA = 0.8;

        this.reagindoIA = false;

        this.ReconhecimentoVoz =
            window.SpeechRecognition ||
            window.webkitSpeechRecognition;

        this.reconhecedor = null;

        this.mensagem.setAttribute(
            'value',
            'Use as setas para movimentar sua raquete.'
        );

    },

    sortearDirecao: function () {

        const sinalZ = Math.random() < 0.5 ? -1 : 1;

        this.direcao = {
            x: (Math.random() * 2) - 1,
            y: (Math.random() * 2) - 1,
            z: sinalZ
        };

        this.normalizarDirecao();

    },

    normalizarDirecao: function () {

        const tamanho = Math.sqrt(
            this.direcao.x ** 2 +
            this.direcao.y ** 2 +
            this.direcao.z ** 2
        );

        this.direcao.x /= tamanho;
        this.direcao.y /= tamanho;
        this.direcao.z /= tamanho;

    },

    tick: function (tempo, delta) {

        if (this.estado !== 'jogando') return;

        const dt = Math.min(delta / 1000, 0.05);

        this.movimentarRaquete(dt);
        this.movimentarIA(dt);
        this.movimentarBola(dt);

    },

    movimentarRaquete: function (dt) {

        if (this.teclas['ArrowLeft']) {
            this.posicaoJogador.x -= this.velocidadeRaquete * dt;
        }

        if (this.teclas['ArrowRight']) {
            this.posicaoJogador.x += this.velocidadeRaquete * dt;
        }

        if (this.teclas['ArrowUp']) {
            this.posicaoJogador.y += this.velocidadeRaquete * dt;
        }

        if (this.teclas['ArrowDown']) {
            this.posicaoJogador.y -= this.velocidadeRaquete * dt;
        }

        this.posicaoJogador.x = Math.max(
            -3.2,
            Math.min(3.2, this.posicaoJogador.x)
        );

        this.posicaoJogador.y = Math.max(
            1.2,
            Math.min(4.8, this.posicaoJogador.y)
        );

        this.jogador.setAttribute('position', {
            x: this.posicaoJogador.x,
            y: this.posicaoJogador.y,
            z: 10
        });

    },

    movimentarIA: function (dt) {

        if (this.direcao.z >= 0) {
            this.reagindoIA = false;
            this.contadorReacaoIA = 0;
            return;
        }

        if (!this.reagindoIA) {
            this.reagindoIA = true;
            this.contadorReacaoIA =
                this.tempoReacaoIA + this.bufferIA;
        }

        if (this.contadorReacaoIA > 0) {
            this.contadorReacaoIA -= dt;
            return;
        }

        const distanciaZ = this.posicao.z - (-9.8);

        const tempoImpacto = distanciaZ / (
            -this.direcao.z * this.velocidade
        );

        const alvoX = this.preverCoordenada(
            this.posicao.x,
            this.direcao.x * this.velocidade,
            tempoImpacto,
            -this.limiteX + this.raioBola,
            this.limiteX - this.raioBola
        );

        const alvoY = this.preverCoordenada(
            this.posicao.y,
            this.direcao.y * this.velocidade,
            tempoImpacto,
            this.limiteYMin + this.raioBola,
            this.limiteYMax - this.raioBola
        );

        const diferencaX = alvoX - this.posicaoIA.x;
        const diferencaY = alvoY - this.posicaoIA.y;

        const distancia = Math.sqrt(
            diferencaX ** 2 +
            diferencaY ** 2
        );

        if (distancia > 0) {

            const movimento = Math.min(
                this.velocidadeIA * dt,
                distancia
            );

            this.posicaoIA.x +=
                (diferencaX / distancia) * movimento;

            this.posicaoIA.y +=
                (diferencaY / distancia) * movimento;

        }

        this.posicaoIA.x = Math.max(
            -3.2,
            Math.min(3.2, this.posicaoIA.x)
        );

        this.posicaoIA.y = Math.max(
            1.2,
            Math.min(4.8, this.posicaoIA.y)
        );

        this.adversario.setAttribute('position', {
            x: this.posicaoIA.x,
            y: this.posicaoIA.y,
            z: -10
        });

    },

    preverCoordenada: function (
        posicao,
        velocidade,
        tempo,
        minimo,
        maximo
    ) {

        const tamanho = maximo - minimo;
        const periodo = tamanho * 2;

        let previsao =
            posicao - minimo + velocidade * tempo;

        previsao = ((previsao % periodo) + periodo) % periodo;

        if (previsao > tamanho) {
            previsao = periodo - previsao;
        }

        return minimo + previsao;

    },

    movimentarBola: function (dt) {

        const raio = this.raioBola;

        this.posicao.x += this.direcao.x * this.velocidade * dt;
        this.posicao.y += this.direcao.y * this.velocidade * dt;
        this.posicao.z += this.direcao.z * this.velocidade * dt;

        if (this.posicao.x >= this.limiteX - raio) {
            this.posicao.x = this.limiteX - raio;
            this.direcao.x *= -1;
            this.acelerar();
        }

        if (this.posicao.x <= -this.limiteX + raio) {
            this.posicao.x = -this.limiteX + raio;
            this.direcao.x *= -1;
            this.acelerar();
        }

        if (this.posicao.y >= this.limiteYMax - raio) {
            this.posicao.y = this.limiteYMax - raio;
            this.direcao.y *= -1;
            this.acelerar();
        }

        if (this.posicao.y <= this.limiteYMin + raio) {
            this.posicao.y = this.limiteYMin + raio;
            this.direcao.y *= -1;
            this.acelerar();
        }

        if (
            this.direcao.z < 0 &&
            this.posicao.z <= -9.8
        ) {

            if (this.colidirRaquete(this.adversario)) {
                this.posicao.z = -9.8;
                this.refletirRaquete(this.adversario);

            } else if (this.posicao.z <= -15.8) {
                this.finalizarRodada('jogador');
            }

        }

        if (
            this.direcao.z > 0 &&
            this.posicao.z >= 9.8
        ) {

            if (this.colidirRaquete(this.jogador)) {
                this.posicao.z = 9.8;
                this.refletirRaquete(this.jogador);

            } else if (this.posicao.z >= 15.8) {
                this.finalizarRodada('ia');
            }

        }

        this.bola.setAttribute('position', this.posicao);

    },

    colidirRaquete: function (raquete) {

        const posicaoRaquete = raquete.getAttribute('position');

        return (
            Math.abs(this.posicao.x - posicaoRaquete.x) <=
                this.larguraEscudo / 2 + this.raioBola &&

            Math.abs(this.posicao.y - posicaoRaquete.y) <=
                this.alturaEscudo / 2 + this.raioBola
        );

    },

    refletirRaquete: function (raquete) {

        const posicaoRaquete = raquete.getAttribute('position');

        const desvioX =
            (this.posicao.x - posicaoRaquete.x) * 0.15;

        const desvioY =
            (this.posicao.y - posicaoRaquete.y) * 0.15;

        this.direcao.z *= -1;
        this.direcao.x += desvioX;
        this.direcao.y += desvioY;

        this.normalizarDirecao();
        this.alterarVelocidade();

        if (raquete === this.jogador) {
            this.bufferIA = Math.min(
                this.bufferIA + this.aumentoBufferIA,
                this.bufferMaximoIA
            );
        }

    },

    alterarVelocidade: function () {

        const variacao =
            (Math.floor(Math.random() * 16) - 5) / 10;

        this.velocidade = Math.max(
            this.velocidadeMinima,
            Math.min(
                this.velocidadeMaxima,
                this.velocidade + variacao
            )
        );

    },

    acelerar: function () {

        this.velocidade = Math.min(
            this.velocidade * this.fatorAceleracao,
            this.velocidadeMaxima
        );

    },

    finalizarRodada: function (vencedor) {

        if (this.estado !== 'jogando') return;

        this.estado = 'pausado';

        if (vencedor === 'jogador') {
            this.pontosJogador++;
        } else {
            this.pontosIA++;
        }

        if (
            this.pontosJogador >= this.maximoPontos ||
            this.pontosIA >= this.maximoPontos
        ) {

            this.estado = 'fim';

            const resultado =
                this.pontosJogador > this.pontosIA
                    ? 'VOCÊ VENCEU!'
                    : 'GAME OVER!';

            this.mensagem.setAttribute(
                'value',
                resultado +
                '\nPlacar: ' +
                this.pontosJogador +
                ' x ' +
                this.pontosIA
            );

            return;

        }

        this.rodada++;

        if (vencedor === 'ia') {

            this.estado = 'aguardandoResposta';

            this.mensagem.setAttribute(
                'value',
                'Você perdeu a rodada!\n' +
                'Deseja modificar alguma configuração?\n' +
                'Pressione V para responder por voz.'
            );

            this.falar(
                'Você perdeu a rodada. Deseja modificar alguma configuração? Pressione V e responda sim ou não.'
            );

        } else {

            this.mensagem.setAttribute(
                'value',
                'Você ganhou a rodada!\n' +
                'Placar: ' +
                this.pontosJogador +
                ' x ' +
                this.pontosIA +
                '\nPróxima rodada...'
            );

            setTimeout(() => {
                this.iniciarProximaRodada();
            }, 2000);

        }

    },

    iniciarProximaRodada: function () {

        if (this.estado === 'fim') return;

        this.posicao = { x: 0, y: 3, z: 0 };

        this.bola.setAttribute('position', this.posicao);

        this.posicaoJogador = { x: 0, y: 3 };
        this.posicaoIA = { x: 0, y: 3 };

        this.jogador.setAttribute('position', '0 3 10');
        this.adversario.setAttribute('position', '0 3 -10');

        this.bufferIA = 0;
        this.reagindoIA = false;
        this.contadorReacaoIA = 0;

        this.sortearDirecao();

        this.estado = 'jogando';

        this.mensagem.setAttribute(
            'value',
            'Rodada ' + this.rodada +
            '\nPlacar: ' +
            this.pontosJogador +
            ' x ' +
            this.pontosIA
        );

    },

    falar: function (texto, callback) {

        if (!('speechSynthesis' in window)) {
            if (callback) callback();
            return;
        }

        window.speechSynthesis.cancel();

        const fala = new SpeechSynthesisUtterance(texto);

        fala.lang = 'pt-BR';
        fala.rate = 1;

        if (callback) {
            fala.onend = callback;
        }

        window.speechSynthesis.speak(fala);

    },

    ouvirConfirmacao: function () {

        if (!this.ReconhecimentoVoz) {

            this.mensagem.setAttribute(
                'value',
                'Reconhecimento de voz não disponível neste navegador.'
            );

            return;

        }

        this.mensagem.setAttribute(
            'value',
            'Estou ouvindo. Responda sim ou não.'
        );

        this.reconhecedor = new this.ReconhecimentoVoz();

        this.reconhecedor.lang = 'pt-BR';
        this.reconhecedor.interimResults = false;
        this.reconhecedor.maxAlternatives = 1;

        this.reconhecedor.onresult = (evento) => {

            const resposta = evento.results[0][0].transcript
                .toLowerCase()
                .trim();

            if (
                resposta.includes('sim') ||
                resposta.includes('quero')
            ) {

                this.mensagem.setAttribute(
                    'value',
                    'Diga o que deseja modificar.'
                );

                this.falar(
                    'Diga o que deseja modificar.',
                    () => this.ouvirPedido()
                );

            } else if (
                resposta.includes('não') ||
                resposta.includes('nao')
            ) {

                this.falar('Continuando para a próxima rodada.');
                this.iniciarProximaRodada();

            } else {

                this.mensagem.setAttribute(
                    'value',
                    'Não entendi. Pressione V para tentar novamente.'
                );

            }

        };

        this.reconhecedor.onerror = () => {

            this.mensagem.setAttribute(
                'value',
                'Não consegui ouvir. Pressione V para tentar novamente.'
            );

        };

        this.reconhecedor.start();

    },

    ouvirPedido: function () {

        if (!this.ReconhecimentoVoz) return;

        this.mensagem.setAttribute(
            'value',
            'Estou ouvindo seu pedido...'
        );

        this.reconhecedor = new this.ReconhecimentoVoz();

        this.reconhecedor.lang = 'pt-BR';
        this.reconhecedor.interimResults = false;
        this.reconhecedor.maxAlternatives = 1;

        this.reconhecedor.onresult = (evento) => {

            const pedido = evento.results[0][0].transcript;

            this.mensagem.setAttribute(
                'value',
                'Analisando seu pedido...'
            );

            this.consultarGemini(pedido);

        };

        this.reconhecedor.onerror = () => {

            this.mensagem.setAttribute(
                'value',
                'Não consegui ouvir seu pedido. Pressione V para tentar novamente.'
            );

        };

        this.reconhecedor.start();

    },

    consultarGemini: async function (pedido) {

        try {

            const resposta = await fetch(
                this.API_URL + '/api/modificar',
                {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify({
                        pedido: pedido
                    })
                }
            );

            if (!resposta.ok) {
                const detalhe = await resposta.text();
                throw new Error(
                    'Erro HTTP ' + resposta.status + ': ' + detalhe
                );
            }

            const resultado = await resposta.json();

            this.aplicarAlteracoes(resultado.alteracoes);

            this.mensagem.setAttribute(
                'value',
                resultado.mensagem +
                '\nPróxima rodada...'
            );

            this.falar(resultado.mensagem);

            setTimeout(() => {
                this.iniciarProximaRodada();
            }, 2500);

        } catch (erro) {

            console.error('Falha na consulta ao Gemini:', erro);

            this.mensagem.setAttribute(
                'value',
                'Não foi possível consultar o Gemini.\n' +
                erro.message
            );

            this.falar(
                'Não foi possível consultar o assistente.'
            );

            setTimeout(() => {
                this.iniciarProximaRodada();
            }, 5000);

        }

    },

    aplicarAlteracoes: function (alteracoes) {

        if (!alteracoes) return;

        if (typeof alteracoes.velocidadeBola === 'number') {
            this.velocidade = Math.max(
                1,
                Math.min(20, alteracoes.velocidadeBola)
            );
        }

        if (typeof alteracoes.tamanhoBola === 'number') {

            this.tamanhoBola = Math.max(
                0.2,
                Math.min(1.2, alteracoes.tamanhoBola)
            );

            this.raioBola = this.tamanhoBola / 2;

            this.bola.setAttribute('geometry', {
                primitive: 'box',
                width: this.tamanhoBola,
                height: this.tamanhoBola,
                depth: this.tamanhoBola
            });

        }

        if (typeof alteracoes.tamanhoParedes === 'number') {

            this.tamanhoParedes = Math.max(
                0.5,
                Math.min(2, alteracoes.tamanhoParedes)
            );

            this.paredes.forEach(parede => {

                if (parede) {
                    parede.setAttribute('scale', {
                        x: this.tamanhoParedes,
                        y: this.tamanhoParedes,
                        z: this.tamanhoParedes
                    });
                }

            });

        }

        if (typeof alteracoes.larguraEscudo === 'number') {
            this.larguraEscudo = Math.max(
                0.5,
                Math.min(4, alteracoes.larguraEscudo)
            );
        }

        if (typeof alteracoes.alturaEscudo === 'number') {
            this.alturaEscudo = Math.max(
                0.5,
                Math.min(3, alteracoes.alturaEscudo)
            );
        }

        this.jogador.setAttribute(
            'geometry',
            'width',
            this.larguraEscudo
        );

        this.adversario.setAttribute(
            'geometry',
            'width',
            this.larguraEscudo
        );

        this.jogador.setAttribute(
            'geometry',
            'height',
            this.alturaEscudo
        );

        this.adversario.setAttribute(
            'geometry',
            'height',
            this.alturaEscudo
        );

        if (typeof alteracoes.velocidadeIA === 'number') {
            this.velocidadeIA = Math.max(
                1,
                Math.min(15, alteracoes.velocidadeIA)
            );
        }

        if (typeof alteracoes.tempoReacaoIA === 'number') {
            this.tempoReacaoIA = Math.max(
                0,
                Math.min(2, alteracoes.tempoReacaoIA)
            );
        }

        if (typeof alteracoes.bufferMaximoIA === 'number') {

            this.bufferMaximoIA = Math.max(
                0,
                Math.min(2, alteracoes.bufferMaximoIA)
            );

            this.bufferIA = Math.min(
                this.bufferIA,
                this.bufferMaximoIA
            );

        }

    },

    remove: function () {

        window.removeEventListener(
            'keydown',
            this.teclaPressionada
        );

        window.removeEventListener(
            'keyup',
            this.teclaSolta
        );

        if (this.reconhecedor) {
            this.reconhecedor.abort();
        }

        if ('speechSynthesis' in window) {
            window.speechSynthesis.cancel();
        }

    }

});

AFRAME.registerComponent('painel-temporario', {

    init: function () {

        this.painel = this.el.parentElement;
        this.temporizador = null;

        this.painel.setAttribute('visible', false);

        this.observador = new MutationObserver(() => {

            this.painel.setAttribute('visible', true);

            clearTimeout(this.temporizador);

            this.temporizador = setTimeout(() => {
                this.painel.setAttribute('visible', false);
            }, 2500);

        });

        this.observador.observe(this.el, {
            attributes: true,
            attributeFilter: ['value', 'text']
        });

    },

    remove: function () {

        clearTimeout(this.temporizador);

        if (this.observador) {
            this.observador.disconnect();
        }

    }

});

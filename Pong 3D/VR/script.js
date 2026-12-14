
AFRAME.registerComponent('pong', {

    init: function () {

        this.bola = document.querySelector('#bola');

        this.escudoEsquerdo = document.querySelector('#escudoEsquerdo');
        this.escudoDireito = document.querySelector('#escudoDireito');

        this.controleEsquerdo = document.querySelector('#controleEsquerdo');
        this.controleDireito = document.querySelector('#controleDireito');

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

        // Endereço do servidor Gemini
        this.API_URL = 'https://projetopong3dvr.onrender.com';

        // Limites da arena
        this.limiteX = 4.75;
        this.limiteYMin = 0.25;
        this.limiteYMax = 5.75;

        // Bola
        this.posicao = { x: 0, y: 3, z: 0 };

        this.velocidadeInicial = 5;
        this.velocidade = this.velocidadeInicial;
        this.velocidadeMaxima = 20;
        this.velocidadeMinima = 1;
        this.fatorAceleracao = 1.10;

        this.tamanhoBola = 0.4;
        this.raioBola = this.tamanhoBola / 2;
        this.tamanhoParedes = 1;

        this.sortearDirecao();

        // Escudos amigos
        this.larguraEscudo = 1.2;
        this.alturaEscudo = 1.6;

        this.posicaoEscudoEsquerdo = { x: -1.5, y: 3 };
        this.posicaoEscudoDireito = { x: 1.5, y: 3 };

        this.atualizarTamanhoEscudos();

        // Controles VR
        this.controleEsquerdoConectado = false;
        this.controleDireitoConectado = false;

        this.vetorEsquerdo = new AFRAME.THREE.Vector3();
        this.vetorDireito = new AFRAME.THREE.Vector3();

        this.controleEsquerdo.addEventListener(
            'controllerconnected',
            () => {
                this.controleEsquerdoConectado = true;
            }
        );

        this.controleDireito.addEventListener(
            'controllerconnected',
            () => {
                this.controleDireitoConectado = true;
            }
        );

        this.controleEsquerdo.addEventListener(
            'controllerdisconnected',
            () => {
                this.controleEsquerdoConectado = false;
            }
        );

        this.controleDireito.addEventListener(
            'controllerdisconnected',
            () => {
                this.controleDireitoConectado = false;
            }
        );

        // Inteligência artificial
        this.velocidadeIA = 7;

        this.posicaoIA = { x: 0, y: 3 };

        this.bufferIA = 0;
        this.aumentoBufferIA = 0.04;
        this.bufferMaximoIA = 0.8;

        this.atrasoBaseIA = 0;
        this.contadorReacaoIA = 0;
        this.reagindoIA = false;

        // Melhor de cinco
        this.vitoriasJogador = 0;
        this.vitoriasAdversario = 0;
        this.rodada = 1;
        this.vitoriasNecessarias = 3;

        // Estados do jogo
        this.estado = 'jogando';

        // Reconhecimento de voz
        const Reconhecimento =
            window.SpeechRecognition ||
            window.webkitSpeechRecognition;

        this.reconhecimentoDisponivel = !!Reconhecimento;
        this.ouvindo = false;
        this.reconhecimento = null;

        if (this.reconhecimentoDisponivel) {

            this.reconhecimento = new Reconhecimento();

            this.reconhecimento.lang = 'pt-BR';
            this.reconhecimento.continuous = false;
            this.reconhecimento.interimResults = false;
            this.reconhecimento.maxAlternatives = 1;

            this.reconhecimento.onresult = (evento) => {

                const texto =
                    evento.results[0][0].transcript.trim();

                this.ouvindo = false;

                this.processarPedidoFalado(texto);
            };

            this.reconhecimento.onerror = (evento) => {

                this.ouvindo = false;

                console.error(
                    'Erro no reconhecimento:',
                    evento.error
                );

                if (this.estado === 'aguardandoPedido') {
                    this.mostrarMensagem(
                        'Não consegui ouvir.\nAperte o gatilho e tente novamente.'
                    );
                }
            };

            this.reconhecimento.onend = () => {
                this.ouvindo = false;
            };
        }

        // O jogador aperta um gatilho para falar
        this.controleEsquerdo.addEventListener(
            'triggerdown',
            () => this.iniciarReconhecimento()
        );

        this.controleDireito.addEventListener(
            'triggerdown',
            () => this.iniciarReconhecimento()
        );

        this.mostrarMensagem('PONG 3D VR\nRodada 1 de 5');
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

        this.atualizarEscudos();
        this.movimentarIA(dt);
        this.movimentarBola(dt);
    },

    atualizarTamanhoEscudos: function () {

        this.escudoEsquerdo.setAttribute('geometry', {
            primitive: 'box',
            width: this.larguraEscudo,
            height: this.alturaEscudo,
            depth: 0.4
        });

        this.escudoDireito.setAttribute('geometry', {
            primitive: 'box',
            width: this.larguraEscudo,
            height: this.alturaEscudo,
            depth: 0.4
        });
    },

    atualizarEscudos: function () {

        if (this.controleEsquerdoConectado) {

            this.controleEsquerdo.object3D.getWorldPosition(
                this.vetorEsquerdo
            );

            this.posicaoEscudoEsquerdo.x = this.vetorEsquerdo.x;
            this.posicaoEscudoEsquerdo.y = this.vetorEsquerdo.y;
        }

        if (this.controleDireitoConectado) {

            this.controleDireito.object3D.getWorldPosition(
                this.vetorDireito
            );

            this.posicaoEscudoDireito.x = this.vetorDireito.x;
            this.posicaoEscudoDireito.y = this.vetorDireito.y;
        }

        this.posicaoEscudoEsquerdo.x = Math.max(
            -3.8,
            Math.min(3.8, this.posicaoEscudoEsquerdo.x)
        );

        this.posicaoEscudoEsquerdo.y = Math.max(
            1.2,
            Math.min(4.8, this.posicaoEscudoEsquerdo.y)
        );

        this.posicaoEscudoDireito.x = Math.max(
            -3.8,
            Math.min(3.8, this.posicaoEscudoDireito.x)
        );

        this.posicaoEscudoDireito.y = Math.max(
            1.2,
            Math.min(4.8, this.posicaoEscudoDireito.y)
        );

        this.escudoEsquerdo.setAttribute('position', {
            x: this.posicaoEscudoEsquerdo.x,
            y: this.posicaoEscudoEsquerdo.y,
            z: 10
        });

        this.escudoDireito.setAttribute('position', {
            x: this.posicaoEscudoDireito.x,
            y: this.posicaoEscudoDireito.y,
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
                this.atrasoBaseIA + this.bufferIA;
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

        // Parede direita
        if (this.posicao.x >= this.limiteX - raio) {
            this.posicao.x = this.limiteX - raio;
            this.direcao.x *= -1;
            this.acelerar();
        }

        // Parede esquerda
        if (this.posicao.x <= -this.limiteX + raio) {
            this.posicao.x = -this.limiteX + raio;
            this.direcao.x *= -1;
            this.acelerar();
        }

        // Teto
        if (this.posicao.y >= this.limiteYMax - raio) {
            this.posicao.y = this.limiteYMax - raio;
            this.direcao.y *= -1;
            this.acelerar();
        }

        // Chão
        if (this.posicao.y <= this.limiteYMin + raio) {
            this.posicao.y = this.limiteYMin + raio;
            this.direcao.y *= -1;
            this.acelerar();
        }

        // Escudos amigos
        if (
            this.direcao.z > 0 &&
            this.posicao.z >= 9.8
        ) {

            if (this.colidirRaquete(this.escudoEsquerdo)) {

                this.posicao.z = 9.8;
                this.refletirRaquete(this.escudoEsquerdo);

            } else if (this.colidirRaquete(this.escudoDireito)) {

                this.posicao.z = 9.8;
                this.refletirRaquete(this.escudoDireito);

            } else if (this.posicao.z >= 15.8) {

                this.registrarResultado('derrota');
                return;
            }
        }

        // Escudo adversário
        if (
            this.direcao.z < 0 &&
            this.posicao.z <= -9.8
        ) {

            if (this.colidirRaquete(this.adversario)) {

                this.posicao.z = -9.8;
                this.refletirRaquete(this.adversario);

            } else if (this.posicao.z <= -15.8) {

                this.registrarResultado('vitoria');
                return;
            }
        }

        this.bola.setAttribute('position', this.posicao);
    },

    colidirRaquete: function (raquete) {

        const posicaoRaquete = raquete.getAttribute('position');

        let largura = 1.5 + this.raioBola;
        let altura = 0.9 + this.raioBola;

        if (
            raquete === this.escudoEsquerdo ||
            raquete === this.escudoDireito
        ) {

            largura =
                this.larguraEscudo / 2 + this.raioBola;

            altura =
                this.alturaEscudo / 2 + this.raioBola;
        }

        return (
            Math.abs(this.posicao.x - posicaoRaquete.x) <= largura &&
            Math.abs(this.posicao.y - posicaoRaquete.y) <= altura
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

        if (
            raquete === this.escudoEsquerdo ||
            raquete === this.escudoDireito
        ) {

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

    registrarResultado: function (resultado) {

        if (this.estado !== 'jogando') return;

        this.estado = 'pausado';

        if (resultado === 'vitoria') {
            this.vitoriasJogador++;
        } else {
            this.vitoriasAdversario++;
        }

        const placar =
            this.vitoriasJogador + ' x ' +
            this.vitoriasAdversario;

        if (
            this.vitoriasJogador >= this.vitoriasNecessarias ||
            this.vitoriasAdversario >= this.vitoriasNecessarias
        ) {

            this.estado = 'fim';

            if (
                this.vitoriasJogador >= this.vitoriasNecessarias
            ) {

                this.mostrarMensagem(
                    'VOCÊ VENCEU!\nPlacar: ' + placar
                );

                this.falar('Você venceu a série!');

            } else {

                this.mostrarMensagem(
                    'FIM DE JOGO!\nPlacar: ' + placar
                );

                this.falar('Fim de jogo. Você perdeu a série.');
            }

            return;
        }

        if (resultado === 'derrota') {

            this.estado = 'aguardandoPedido';

            this.mostrarMensagem(
                'Rodada perdida!\n' +
                'Placar: ' + placar + '\n' +
                'Aperte um gatilho e diga o que deseja mudar.\n' +
                'Ou diga "não" para continuar.'
            );

            this.falar(
                'Você perdeu esta rodada. ' +
                'Se quiser, diga o que deseja mudar no jogo. ' +
                'Ou diga não para continuar.'
            );

        } else {

            this.mostrarMensagem(
                'Você venceu a rodada!\n' +
                'Placar: ' + placar + '\n' +
                'Próxima rodada em instantes.'
            );

            setTimeout(() => {
                this.iniciarProximaRodada();
            }, 2500);
        }
    },

    iniciarProximaRodada: function () {

        if (this.estado === 'fim') return;

        this.rodada++;

        this.posicao = {
            x: 0,
            y: 3,
            z: 0
        };

        this.velocidade = this.velocidadeInicial;

        this.sortearDirecao();

        this.posicaoIA = {
            x: 0,
            y: 3
        };

        this.adversario.setAttribute('position', {
            x: 0,
            y: 3,
            z: -10
        });

        this.bufferIA = 0;
        this.contadorReacaoIA = 0;
        this.reagindoIA = false;

        this.posicaoEscudoEsquerdo = {
            x: -1.5,
            y: 3
        };

        this.posicaoEscudoDireito = {
            x: 1.5,
            y: 3
        };

        this.escudoEsquerdo.setAttribute('position', {
            x: -1.5,
            y: 3,
            z: 10
        });

        this.escudoDireito.setAttribute('position', {
            x: 1.5,
            y: 3,
            z: 10
        });

        this.bola.setAttribute('position', this.posicao);

        this.estado = 'jogando';

        this.mostrarMensagem(
            'Rodada ' + this.rodada + ' de 5\n' +
            'Placar: ' +
            this.vitoriasJogador + ' x ' +
            this.vitoriasAdversario
        );
    },

    iniciarReconhecimento: function () {

        if (
            this.estado !== 'aguardandoPedido' ||
            this.ouvindo
        ) {
            return;
        }

        if (!this.reconhecimentoDisponivel) {

            this.mostrarMensagem(
                'Reconhecimento de voz não disponível neste navegador.'
            );

            this.falar(
                'O reconhecimento de voz não está disponível neste navegador.'
            );

            return;
        }

        try {

            this.ouvindo = true;

            this.mostrarMensagem(
                'Estou ouvindo.\nPode falar.'
            );

            this.reconhecimento.start();

        } catch (erro) {

            this.ouvindo = false;

            console.error(
                'Não foi possível iniciar o microfone:',
                erro
            );

            this.mostrarMensagem(
                'Não consegui iniciar o microfone.\nTente novamente.'
            );
        }
    },

    processarPedidoFalado: async function (pedido) {

        const texto = pedido.toLowerCase();

        // Respostas negativas
        if (
            /\b(não|nao|nada|continuar|deixa assim)\b/.test(texto)
        ) {

            this.mostrarMensagem(
                'Nenhuma alteração realizada.\nPróxima rodada...'
            );

            this.falar(
                'Tudo bem. Vamos para a próxima rodada.'
            );

            setTimeout(() => {
                this.iniciarProximaRodada();
            }, 2000);

            return;
        }

        // Resposta afirmativa sem especificar alteração
        if (
            /^(sim|quero|gostaria|pode|claro)[.! ]*$/.test(texto)
        ) {

            this.mostrarMensagem(
                'Diga qual configuração deseja modificar.'
            );

            this.falar(
                'Certo. Diga qual configuração deseja modificar.'
            );

            return;
        }

        this.estado = 'processandoPedido';

        this.mostrarMensagem('Analisando seu pedido...');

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
                throw new Error(
                    'Erro na resposta do servidor: ' +
                    resposta.status
                );
            }

            const dados = await resposta.json();

            const alteracoes = dados.alteracoes || {};

            this.aplicarAlteracoes(alteracoes);

            const mensagem =
                dados.mensagem || 'Configurações atualizadas.';

            this.mostrarMensagem(
                mensagem + '\nPróxima rodada em instantes.'
            );

            this.falar(mensagem);

            setTimeout(() => {
                this.iniciarProximaRodada();
            }, 3000);

        } catch (erro) {

            console.error(
                'Erro ao consultar servidor:',
                erro
            );

            this.estado = 'aguardandoPedido';

            this.mostrarMensagem(
                'Não consegui acessar o assistente.\n' +
                'Tente novamente ou diga "não".'
            );

            this.falar(
                'Não consegui acessar o assistente. Tente novamente.'
            );
        }
    },

    aplicarAlteracoes: function (alteracoes) {

        if (!alteracoes) return;

        // Velocidade da bola
        if (
            typeof alteracoes.velocidadeBola === 'number' &&
            alteracoes.velocidadeBola >= 1 &&
            alteracoes.velocidadeBola <= 20
        ) {

            this.velocidadeInicial =
                alteracoes.velocidadeBola;

            this.velocidade =
                alteracoes.velocidadeBola;
        }

        // Tamanho da bola
        if (
            typeof alteracoes.tamanhoBola === 'number' &&
            alteracoes.tamanhoBola >= 0.2 &&
            alteracoes.tamanhoBola <= 1.2
        ) {

            this.tamanhoBola = alteracoes.tamanhoBola;
            this.raioBola = this.tamanhoBola / 2;

            this.bola.setAttribute('geometry', {
                primitive: 'box',
                width: this.tamanhoBola,
                height: this.tamanhoBola,
                depth: this.tamanhoBola
            });
        }

        // Tamanho das paredes
        if (
            typeof alteracoes.tamanhoParedes === 'number' &&
            alteracoes.tamanhoParedes >= 0.5 &&
            alteracoes.tamanhoParedes <= 2
        ) {

            this.tamanhoParedes =
                alteracoes.tamanhoParedes;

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

        // Largura dos escudos
        if (
            typeof alteracoes.larguraEscudo === 'number' &&
            alteracoes.larguraEscudo >= 0.5 &&
            alteracoes.larguraEscudo <= 4
        ) {

            this.larguraEscudo =
                alteracoes.larguraEscudo;

            this.atualizarTamanhoEscudos();
        }

        // Altura dos escudos
        if (
            typeof alteracoes.alturaEscudo === 'number' &&
            alteracoes.alturaEscudo >= 0.5 &&
            alteracoes.alturaEscudo <= 3
        ) {

            this.alturaEscudo =
                alteracoes.alturaEscudo;

            this.atualizarTamanhoEscudos();
        }

        // Velocidade da IA
        if (
            typeof alteracoes.velocidadeIA === 'number' &&
            alteracoes.velocidadeIA >= 1 &&
            alteracoes.velocidadeIA <= 15
        ) {

            this.velocidadeIA =
                alteracoes.velocidadeIA;
        }

        // Tempo de reação da IA
        if (
            typeof alteracoes.tempoReacaoIA === 'number' &&
            alteracoes.tempoReacaoIA >= 0 &&
            alteracoes.tempoReacaoIA <= 2
        ) {

            this.atrasoBaseIA =
                alteracoes.tempoReacaoIA;
        }

        // Buffer máximo da IA
        if (
            typeof alteracoes.bufferMaximoIA === 'number' &&
            alteracoes.bufferMaximoIA >= 0 &&
            alteracoes.bufferMaximoIA <= 2
        ) {

            this.bufferMaximoIA =
                alteracoes.bufferMaximoIA;

            this.bufferIA = Math.min(
                this.bufferIA,
                this.bufferMaximoIA
            );
        }
    },

    mostrarMensagem: function (texto) {

        this.mensagem.setAttribute(
            'text',
            'value',
            texto
        );
    },

    falar: function (texto) {

        if (!('speechSynthesis' in window)) return;

        window.speechSynthesis.cancel();

        const fala = new SpeechSynthesisUtterance(texto);

        fala.lang = 'pt-BR';
        fala.rate = 1;

        window.speechSynthesis.speak(fala);
    },

    remove: function () {

        if (this.reconhecimento) {
            this.reconhecimento.abort();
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

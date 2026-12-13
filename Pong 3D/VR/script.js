
AFRAME.registerComponent('pong', {

    init: function () {

        this.bola = document.querySelector('#bola');

        this.escudoEsquerdo = document.querySelector('#escudoEsquerdo');
        this.escudoDireito = document.querySelector('#escudoDireito');

        this.controleEsquerdo = document.querySelector('#controleEsquerdo');
        this.controleDireito = document.querySelector('#controleDireito');

        this.adversario = document.querySelector('#raqueteAdversaria');
        this.mensagem = document.querySelector('#mensagem');

        // Endereço do servidor Gemini.
        // Será preenchido depois da hospedagem.
        this.API_URL = 'https://SEU-SERVIDOR.onrender.com';

        // Limites da arena
        this.limiteX = 4.75;
        this.limiteYMin = 0.25;
        this.limiteYMax = 5.75;

        // Posição inicial da bola
        this.posicao = {
            x: 0,
            y: 3,
            z: 0
        };

        // Velocidade da bola
        this.velocidadeInicial = 5;
        this.velocidade = this.velocidadeInicial;
        this.velocidadeMaxima = 20;
        this.velocidadeMinima = 1;
        this.fatorAceleracao = 1.10;

        this.sortearDirecao();

        // Configurações dos escudos amigos
        this.larguraEscudo = 1.2;
        this.alturaEscudo = 1.6;

        this.posicaoEscudoEsquerdo = {
            x: -1.5,
            y: 3
        };

        this.posicaoEscudoDireito = {
            x: 1.5,
            y: 3
        };

        this.atualizarTamanhoEscudos();

        // Controle dos dispositivos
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

        this.posicaoIA = {
            x: 0,
            y: 3
        };

        this.bufferIA = 0;
        this.aumentoBufferIA = 0.04;
        this.bufferMaximoIA = 0.8;

        this.atrasoBaseIA = 0;
        this.tempoReacaoIA = 0;
        this.reagindoIA = false;

        // Melhor de cinco
        this.vitoriasJogador = 0;
        this.vitoriasAdversario = 0;
        this.rodada = 1;
        this.vitoriasNecessarias = 3;

        // Estados do jogo:
        // jogando, aguardandoPedido, processandoPedido e fim
        this.estado = 'jogando';

        // Reconhecimento de voz
        const Reconhecimento =
            window.SpeechRecognition ||
            window.webkitSpeechRecognition;

        this.reconhecimentoDisponivel = !!Reconhecimento;
        this.ouvindo = false;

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

                console.error('Erro no reconhecimento:', evento.error);

                if (this.estado === 'aguardandoPedido') {

                    this.mostrarMensagem(
                        'Não consegui ouvir. Aperte o gatilho e tente novamente.'
                    );
                }
            };

            this.reconhecimento.onend = () => {
                this.ouvindo = false;
            };
        }

        // O jogador aperta o gatilho para falar após perder uma rodada.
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

        this.escudoEsquerdo.setAttribute(
            'geometry',
            'width',
            this.larguraEscudo
        );

        this.escudoDireito.setAttribute(
            'geometry',
            'width',
            this.larguraEscudo
        );

        this.escudoEsquerdo.setAttribute(
            'geometry',
            'height',
            this.alturaEscudo
        );

        this.escudoDireito.setAttribute(
            'geometry',
            'height',
            this.alturaEscudo
        );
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

        // Limites dos escudos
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
            this.tempoReacaoIA = 0;
            return;
        }

        if (!this.reagindoIA) {
            this.reagindoIA = true;
            this.tempoReacaoIA = Math.min(
                this.atrasoBaseIA + this.bufferIA,
                2
            );
        }

        if (this.tempoReacaoIA > 0) {
            this.tempoReacaoIA -= dt;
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
            -this.limiteX + 0.2,
            this.limiteX - 0.2
        );

        const alvoY = this.preverCoordenada(
            this.posicao.y,
            this.direcao.y * this.velocidade,
            tempoImpacto,
            this.limiteYMin + 0.2,
            this.limiteYMax - 0.2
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

            this.posicaoIA.x += (diferencaX / distancia) * movimento;
            this.posicaoIA.y += (diferencaY / distancia) * movimento;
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

        let previsao = posicao - minimo + velocidade * tempo;

        previsao = ((previsao % periodo) + periodo) % periodo;

        if (previsao > tamanho) {
            previsao = periodo - previsao;
        }

        return minimo + previsao;
    },

    movimentarBola: function (dt) {

        const raio = 0.2;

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

        let largura = 1.5 + 0.2;
        let altura = 0.9 + 0.2;

        if (
            raquete === this.escudoEsquerdo ||
            raquete === this.escudoDireito
        ) {
            largura = this.larguraEscudo / 2 + 0.2;
            altura = this.alturaEscudo / 2 + 0.2;
        }

        return (
            Math.abs(this.posicao.x - posicaoRaquete.x) <= largura &&
            Math.abs(this.posicao.y - posicaoRaquete.y) <= altura
        );
    },

    refletirRaquete: function (raquete) {

        const posicaoRaquete = raquete.getAttribute('position');

        const desvioX = (this.posicao.x - posicaoRaquete.x) * 0.15;
        const desvioY = (this.posicao.y - posicaoRaquete.y) * 0.15;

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

        const variacao = (Math.floor(Math.random() * 16) - 5) / 10;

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
            this.vitoriasJogador + ' x ' + this.vitoriasAdversario;

        // Verifica se alguém alcançou três vitórias
        if (
            this.vitoriasJogador >= this.vitoriasNecessarias ||
            this.vitoriasAdversario >= this.vitoriasNecessarias
        ) {

            this.estado = 'fim';

            if (this.vitoriasJogador >= this.vitoriasNecessarias) {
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

        // Se o jogador perdeu, oferece a alteração por voz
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
        this.tempoReacaoIA = 0;
        this.reagindoIA = false;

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

            this.mostrarMensagem('Estou ouvindo. Pode falar.');

            this.reconhecimento.start();

        } catch (erro) {

            this.ouvindo = false;

            console.error('Não foi possível iniciar o microfone:', erro);

            this.mostrarMensagem(
                'Não consegui iniciar o microfone. Tente novamente.'
            );
        }
    },

    processarPedidoFalado: async function (pedido) {

        const texto = pedido.toLowerCase();

        // Respostas negativas: continuar sem alterações
        if (
            /\b(não|nao|nada|continuar|deixa assim)\b/.test(texto)
        ) {

            this.mostrarMensagem('Nenhuma alteração realizada.');

            this.falar('Tudo bem. Vamos para a próxima rodada.');

            setTimeout(() => {
                this.iniciarProximaRodada();
            }, 2000);

            return;
        }

        // Resposta afirmativa sem especificar a mudança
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
                throw new Error('Erro na resposta do servidor.');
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

            console.error('Erro ao consultar servidor:', erro);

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

        if (
            typeof alteracoes.velocidadeBola === 'number' &&
            alteracoes.velocidadeBola >= 1 &&
            alteracoes.velocidadeBola <= 20
        ) {

            this.velocidadeInicial = alteracoes.velocidadeBola;
            this.velocidade = alteracoes.velocidadeBola;
        }

        if (
            typeof alteracoes.larguraEscudo === 'number' &&
            alteracoes.larguraEscudo >= 0.5 &&
            alteracoes.larguraEscudo <= 4
        ) {

            this.larguraEscudo = alteracoes.larguraEscudo;
            this.atualizarTamanhoEscudos();
        }

        if (
            typeof alteracoes.alturaEscudo === 'number' &&
            alteracoes.alturaEscudo >= 0.5 &&
            alteracoes.alturaEscudo <= 3
        ) {

            this.alturaEscudo = alteracoes.alturaEscudo;
            this.atualizarTamanhoEscudos();
        }

        if (
            typeof alteracoes.velocidadeIA === 'number' &&
            alteracoes.velocidadeIA >= 1 &&
            alteracoes.velocidadeIA <= 15
        ) {

            this.velocidadeIA = alteracoes.velocidadeIA;
        }

        if (
            typeof alteracoes.tempoReacaoIA === 'number' &&
            alteracoes.tempoReacaoIA >= 0 &&
            alteracoes.tempoReacaoIA <= 2
        ) {

            this.atrasoBaseIA = alteracoes.tempoReacaoIA;
        }
    },

    mostrarMensagem: function (texto) {

        this.mensagem.setAttribute('text', 'value', texto);
    },

    falar: function (texto) {

        if (!('speechSynthesis' in window)) return;

        window.speechSynthesis.cancel();

        const fala = new SpeechSynthesisUtterance(texto);

        fala.lang = 'pt-BR';
        fala.rate = 1;

        window.speechSynthesis.speak(fala);
    }

});

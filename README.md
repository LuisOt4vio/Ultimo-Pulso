# Último Pulso

Jogo de terror em primeira pessoa para navegador, com sete andares, sete perseguidores e quatro finais. Dá para jogar a história de Kai sozinho ou descer em grupo de até quatro pessoas.

![O Sentinel, um animatrônico enferrujado, ergue a garra e a marreta diante da Sessão 06](.github/capa.webp)

Você é Kai, a Sessão 07. Acordou dentro da PULSE, a rede subterrânea onde a AETHER guarda o que arrancou das pessoas. Seis sessões tentaram sair antes de você. Uma voz no rádio, Íris, diz que conhece o caminho: para baixo.

**Feito com** React 19, Three.js, TypeScript e Vite.

> **Aviso:** o jogo tem sustos com som alto, violência gráfica, luzes piscando e mudanças rápidas de cor.

## Como rodar

Você precisa do [Node.js](https://nodejs.org) 24 ou mais recente e de um navegador de computador com WebGL 2. O jogo usa mouse e teclado.

```bash
git clone https://github.com/LuisOt4vio/Ultimo-Pulso.git
cd Ultimo-Pulso
npm install
npm run dev
```

Abra <http://127.0.0.1:5178> e clique em **Singleplayer**. No PowerShell, se `npm` for bloqueado, use `npm.cmd`.

## Como se joga

Em cada andar:

1. **Pegue os crachás de quem morreu ali.** São 8 no primeiro andar e 20 no último. Eles pendem de cabos e ganchos, estão pregados na parede ou ainda no pescoço do dono. Chegue perto e aperte E para arrancar. A luzinha verde deles só se vê de perto: no escuro, passe a lanterna pelas paredes, que a faixa do cordão devolve a luz.
2. **Ligue os painéis de manutenção.** São três ou quatro por andar, cada um com uma task. Eles acendem conforme você junta crachás, e o último só liga com todos. Cada painel pronto entrega um pedaço do código do elevador.
3. **Digite o código** de quatro dígitos no painel ao lado do elevador.
4. **Entre na cabine e desça.**

O jogo não pausa enquanto você resolve uma task. Errar faz barulho, e barulho atrai o Firewall. Arrancar um crachá também faz; segure a tecla de andar em silêncio para tirá-lo sem ninguém ouvir. No último andar, terminar o último painel inicia uma contagem de 30 segundos para escapar.

O mapa muda a cada campanha nova: passagens, portas lacradas, lâmpadas e objetos são sorteados. Se você morrer ou continuar depois, a planta daquela campanha continua a mesma.

### No escuro

A lanterna é a única luz que mostra o caminho. As faixas coloridas dos corredores e os olhos dos Firewalls não têm luz própria: só respondem quando o facho bate neles, e as faixas quase nada. Com ela apagada é breu. As poucas lâmpadas que restam no teto marcam um canto, sem iluminar o corredor, e a porta do elevador só se acende quando o andar está pronto. Se a sua tela for escura demais, suba o brilho nos Ajustes.

Os Firewalls também pensam:

- **Rondam o andar inteiro**, sem repetir caminho, e se afastam um pouco depois de cada caçada.
- **Desconfiam.** Um barulho longe, a sua luz numa parede ou o facho nas costas fazem ele ir olhar.
- **Espreitam.** Às vezes ele vem atrás de você sem correr e para quando a luz o acha. Encarar, correr ou deixar chegar perto o faz atacar.
- **Rugem antes de correr.** É a sua chance de abrir distância.
- **Perdem você de vista.** Dobre a esquina e ele corre até onde o viu sumir, depois vasculha as saídas mais prováveis. Do terceiro andar em diante, corta caminho e às vezes finge que foi embora.
- **Cansam.** Em caçada longa ele perde velocidade e acaba desistindo. Na fuga final, não desiste.

### Andares

| Andar | Setor | Firewall | Tasks | Como sobreviver |
| --- | --- | --- | --- | --- |
| 1 | Despertar | Sentinel | Cabos, gerador e triturador | Ele segue o seu rastro |
| 2 | Servidores | Interceptor | Fusíveis, disjuntores e válvula | Ouviu o apito, dobre a esquina |
| 3 | Triagem | Warden | Coração, canos e triturador | Fique imóvel quando o anel passar |
| 4 | Arquivo | Mímico | Cabos, válvula e fusíveis | Não confie no rádio nem siga o chiado |
| 5 | Vigilância | Vigia | Gerador, canos, disjuntores e triturador | Aponte a lanterna para travá-lo |
| 6 | Núcleo | Ceifador | Coração, cabos, fusíveis e válvula | Ele fecha o cerco; mude de direção |
| 7 | Coração | Arconte | Canos, disjuntores, gerador e coração | Alterna pulso, arrancada e silêncio |

Quando você já tem boa parte dos crachás, um segundo Firewall entra no andar.

Os sete são animatrônicos: metal enferrujado, lona rasgada, parafusos e cabos soltos, cada um com a sua arma e a sua cena de morte. O Sentinel ergue uma marreta, o Interceptor morde com uma ratoeira de aço, o Warden prende na caixa torácica, o Mímico arranca o próprio rosto, o Vigia é um olho com pernas, o Ceifador traz uma serra na cauda e o Arconte guarda uma fornalha no peito.

Os Firewalls não estão sozinhos. Cada andar tem a sua assombração de corredor, e nem sempre dá para ter certeza do que passou. Elas não matam, mas o susto é alto.

E há o que não tem dono: passos atrás de você que param quando você se vira, vultos que somem quando você olha, luzes que se apagam do fundo do corredor até onde você está, momentos em que o prédio inteiro se cala. As câmeras de segurança seguem quem passa, e os monitores mostram o que sabem de você. Algumas coisas só acontecem em poucas partidas.

### Memórias e finais

Cada andar tem um rack âmbar com uma memória opcional. Sintonize a onda para recuperá-la ou sobrecarregue o rack para apagá-la. Apagar devolve o fôlego e dispensa até dois crachás, mas atrai os Firewalls. Essas escolhas decidem o final.

Ao pegar o elevador, a memória recuperada naquele andar passa como uma cena animada, vista pelos olhos de quem a viveu. Clique para avançar ou segure Espaço para pular.

As memórias recuperadas ficam em **Singleplayer → Memórias**, no menu, mesmo depois de começar outra campanha.

<details>
<summary>Como chegar a cada final (spoilers)</summary>

O jogo verifica nesta ordem:

1. **Reinício Silencioso:** apague duas ou mais memórias.
2. **Renascimento:** recupere pelo menos cinco memórias, incluindo a do segundo andar (Sinal 041) e a do sexto ou do sétimo, e mantenha a confiança de Íris em quatro ou mais.
3. **Eco Fantasma:** recupere três memórias, incluindo a do sexto ou do sétimo andar, com a confiança positiva ou o Sinal 041. Há rotas alternativas que passam pelo Sinal 041.
4. **Travessia Solitária:** todos os outros casos.

A confiança sobe ao recuperar memórias, resgatar o Sinal 041 e compartilhar a gravação do quarto andar. Ela cai ao apagar memórias e ao ignorar os avisos de Íris.

</details>

## Multiplayer

Um modo à parte da história, para 2 a 4 pessoas. O mapa é sorteado a cada descida e é o mesmo para todos.

1. Em **Multiplayer**, escreva seu nome, crie uma sala e clique em **Copiar convite**. Quem abre o link já chega na sua sala; também dá para digitar o código de quatro letras.
2. Cada um escolhe um personagem. Quem criou a sala escolhe o andar de partida e começa.
3. Os crachás e os painéis valem para o grupo: dividam o andar. O código do elevador só sai com tudo pronto, e a cabine espera todo mundo que está em pé.
4. Quem o Firewall pega cai no chão e tem 60 segundos, menos a cada nova queda no mesmo andar. Um amigo levanta segurando E. Se ninguém vier, a pessoa assiste pelos olhos dos outros e volta no andar seguinte.
5. Se todos caírem, o andar recomeça.

| Personagem | Profissão | O que faz de diferente |
| --- | --- | --- |
| Bento | Eletricista | Erra num painel sem fazer barulho |
| Duda | Socorrista | Levanta quem caiu na metade do tempo |
| Nino | Entregador | Corre muito mais antes de cansar |
| Cida | Zeladora | Enxerga a luzinha dos crachás do dobro da distância |
| Téo | Técnico de som | Escuta os passos do Firewall de longe, até atrás das paredes |
| Jade | Grafiteira | Corre fazendo só o barulho de quem anda |

A tecla G chama a turma: todos veem onde você está, e o Firewall também escuta. Quem fecha a aba ou perde a internet não derruba a partida: outra pessoa assume a sala.

Ninguém precisa de conta, mas o jogo tem que estar num endereço com o servidor das salas (veja [Pôr no ar](#pôr-no-ar)). Rodando em `npm run dev`, a sala junta só as abas do mesmo navegador, o que serve para testar. Ainda não há conversa por voz.

### Pôr no ar

[![Publicar no Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/LuisOt4vio/Ultimo-Pulso)

O arquivo `render.yaml` já diz ao [Render](https://render.com) como montar e ligar o jogo no plano gratuito. Bastam uma conta e o botão acima. Vale para qualquer hospedagem com Node.js 24 ou mais recente e WebSocket: `npm ci && npm run build` monta, `npm start` liga, e a porta vem da variável `PORT`.

No plano gratuito do Render, o servidor dorme depois de 15 minutos sem ninguém e leva cerca de um minuto para acordar. O tráfego incluído é de 5 GB por mês: a primeira visita de cada pessoa gasta uns 7 MB, e a partida em si, muito pouco.

A página do Claude (`npm run build:claude`) é outro caminho, mais fechado: lá, só entra nas salas quem o dono convidou pelo e-mail e está na própria conta do Claude. Quem abre pelo link público joga sozinho.

## Controles

| Tecla | Ação |
| --- | --- |
| W A S D | Andar |
| Mouse | Olhar |
| Shift | Correr, enquanto houver fôlego |
| C | Andar em silêncio, segurando |
| F | Lanterna |
| E | Usar: pegar crachá, abrir painel, rack, teclado e elevador |
| X | Segurar no rack para apagar a memória |
| R | Compartilhar a gravação no quarto andar, segurando, ou recomeçar após a morte |
| T | Pedir direção |
| G | No multiplayer, chamar a turma |
| Espaço | Avançar uma fala ou, segurando, pular a abertura |
| Esc ou P | Pausar; Esc também fecha os painéis |
| M | Silenciar |
| F2 | Ajustes de vídeo |
| F3 | Mostrar FPS e resolução interna |

As teclas de andar, correr, andar em silêncio, lanterna, usar e pausa podem ser trocadas em **Ajustes**. As tasks funcionam arrastando com o mouse ou só pelo teclado.

## Desempenho e acessibilidade

- **Tela:** tela cheia, resolução de 540p até a nativa, VSync, limite de FPS de 60 a 240 ou livre e brilho.
- **Qualidade:** quatro níveis prontos, ou cada item separado: texturas, objetos no corredor, sombras da lanterna, contornos, nitidez e granulado.
- **Resolução dinâmica:** vem ligada e reduz o custo gráfico quando o jogo fica lento, inclusive nas cenas de memória.
- **Câmera:** campo de visão, balanço ao andar e tremor de susto.
- **Áudio:** volume geral e um volume para cada tipo de som: música, ambiente, monstros, sustos, vozes, corpo de Kai e portas e painéis. Há também modo noturno e som em mono.
- **Legendas:** três tamanhos.
- **Movimento reduzido:** pode ser ligado nos Ajustes e já vem ligado se o sistema pedir. Suaviza tremores, flashes e luzes piscando.
- **Progresso:** o andar, as escolhas e os ajustes ficam salvos no próprio navegador.

## Desenvolvimento

| Comando | O que faz |
| --- | --- |
| `npm run dev` | Servidor local na porta 5178 |
| `npm run build` | Verifica os tipos e gera a versão final em `dist` |
| `npm start` | Liga o jogo pronto e as salas do multiplayer na porta 10000 (rode `npm run build` antes) |
| `npm run build:claude` | Gera, em `dist/claude`, a versão da página do Claude |
| `npm run preview` | Abre a versão gerada em `dist` |
| `npm test` | Testes de lógica: mapa, tasks, finais, saves, áudio e movimento dos Firewalls |
| `npm run typecheck` | Verificação do TypeScript |
| `npm run lint` | ESLint |
| `npm run test:e2e` | Percorre a campanha inteira no navegador |
| `npm run test:crew` | Joga o multiplayer com quatro abas ao mesmo tempo |

Com `npm run dev` rodando, o botão **Cenas** do menu (ou `/?cenas` no endereço) abre a sala de cenas: ela passa a abertura, as mortes, as memórias, os elevadores, os sustos e os finais, com pausa, câmera lenta, quadro a quadro e anotações. Ela não mexe no progresso salvo e não entra na versão final.

Os testes de campanha e de multiplayer usam o Microsoft Edge e o Playwright, que é instalado fora do projeto. Com `npm run dev` rodando, abra outro PowerShell:

```powershell
$qa = Join-Path $env:TEMP 'ultimo-pulso-qa'
npm.cmd install --prefix $qa playwright@1.66.1
$env:NODE_PATH = Join-Path $qa 'node_modules'
npm.cmd run test:e2e
npm.cmd run test:crew
```

### Estrutura

```text
src/            Telas e painéis em React
src/game/       Cena 3D, Firewalls, mapa, tasks, áudio e história
src/net/        Multiplayer: sala, resumo de cada jogador e ligação
server/         O servidor: entrega o jogo e repassa os resumos em cada sala
public/         Imagens, texturas e sons
tests/          Testes de lógica e de campanha
tools/historia/ As pessoas da história: Kai, Íris, Maya, Cael, guardas e cópias (gera os modelos)
tools/turma/    As seis pessoas do multiplayer, e a conversão de todos para o jogo (gera public/turma, public/cast e public/crew)
tools/elenco/   Escultura antiga dos personagens; só enxuga.ts ainda é usado
tools/sustos/   As assombrações (gera public/sustos)
tools/sons/     Montagem dos efeitos sonoros (gera public/audio/efeitos.mp3 e fundos.mp3)
assets.json     Origem das imagens e vozes geradas (usado nos testes)
```

Por onde começar em `src/game`:

- `GameScene.ts`: o laço do jogo e as regras da partida.
- `maze.ts` e `variation.ts`: a planta dos andares e a variação de cada campanha.
- `stalker.ts` e `perception.ts`: a cabeça dos Firewalls. O primeiro decide para onde ir (ronda, busca, atalho, finta); o segundo guarda o que cada um sente e lembra.
- `gleam.ts`: quanto da lanterna volta nos olhos e no corpo de cada Firewall. As faixas dos corredores fazem o mesmo em `visuals.ts`.
- `taskRun.ts`: quais tasks cada andar tem; `benchArt.ts` desenha as bancadas e `taskSites.ts` escolhe onde os painéis ficam.
- `haunts.ts` e `haunting.ts`: as assombrações dos corredores e o susto grande. Os corpos ficam em `public/sustos` (feitos por `tools/sustos`), e os arquivos `apparition*.ts` cuidam de carga, pele, movimento e do bote de cada andar.
- `lobby*.ts`: o saguão do multiplayer (cenário, pessoas, gestos e o que cada uma faz enquanto espera); a tela está em `src/LobbyStage.tsx`.
- `unease.ts`: o medo sem inimigo. Decide quando vêm os passos, os vultos, o silêncio, o apagão e os eventos raros, e onde ficam as câmeras (`cctv.ts`) e os monitores (`screens.ts`).
- `shelf.ts`: os efeitos gravados. `shelfTable.ts` é gerado por `tools/sons` e diz onde começa cada um; se o arquivo não carregar, o jogo volta aos sons sintetizados.
- `torches.ts`, `prowl.ts` e `menuScore.ts`: o menu (as lanternas, o que o Firewall faz e a trilha); as telas estão em `src/MainMenu.tsx`.
- `coop.ts`, `mates.ts` e `crew.ts`: as regras em grupo, os amigos na tela e os seis personagens. Em `src/net`, `link.ts` liga as pessoas (`web.ts` pelo servidor do jogo), `packet.ts` é o resumo que cada uma manda, `session.ts` cuida da sala e `party.ts` das decisões, que todos os computadores calculam igual: o servidor só repassa.
- `story.ts`: diálogos, memórias e a escolha do final.
- `recall.ts` e `recallSets.ts`: roteiro e encenação das memórias; `cabinSet.ts` é a cabine do elevador.
- `strikes.ts` e `fracture.ts`: os golpes no vidro e o vidro que trinca e estilhaça. O primeiro é gerado de capturas de movimento por `tools/historia/golpes.mjs`.
- `clips.ts` e `screening.ts`: a lista e o projetor da sala de cenas; a tela está em `src/SceneRoom.tsx`.
- `props.ts`, `dressing.ts` e `lamps.ts`: objetos, marcas nas paredes e iluminação.
- `badgePlan.ts`, `badgeStands.ts` e `badges.ts`: onde fica cada crachá, no que ele está preso e a mão que o arranca (a de Kai ou, em grupo, a de quem joga).
- `mates.ts`, `viewhand.ts` e `flashlight.ts`: o corpo dos amigos, a mão de quem joga em grupo e a lanterna que todos seguram. A altura de cada pessoa é a dos olhos (`eyes`, em `crew.ts`) e vale para o corpo e para a câmera.
- `sculpt.ts`: a escultura dos corpos. Cada Firewall tem o seu arquivo (`sentinel.ts`, `hound.ts`, `warden.ts`, `mimic.ts`, `watcher.ts`, `reaper.ts` e `archon.ts`).
- Cada Firewall tem três pesos de malha (até cerca de 45, 90 e 160 mil triângulos), que seguem o ajuste de texturas; longe da câmera vale sempre o mais leve. Os lados são sempre os de quem o encara: no Sentinel, marreta à direita, garra e perna manca à esquerda.
- `troupe.ts`, `flesh.ts` e `actors.ts`: os personagens humanos das cenas (Kai, Íris, Maya, os guardas, a Sessão 01, as cópias e as almas): carga e esqueleto, acabamento e movimento. As malhas ficam em `public/cast` e são geradas por `node tools/turma/jogo.mjs historia`, a partir dos modelos de `tools/historia`. O olho de vidro da Kai é o esquerdo dela; a mão dourada do Cael, a direita dele.
- `works.ts`: as peças que eles dividem (metais, lona, lentes, engrenagens, mãos de aço) e como as luzes piscam.
- `pelt.ts` e `dermis.ts`: o acabamento de metal, pano e pele e as texturas dele.
- `gait.ts` e `crawl.ts`: o jeito de andar, com dois pés ou com quatro patas ou mais.
- `foley.ts`: os sons do corpo de cada Firewall (passos, motor e voz) e o da marreta.
- `wield.ts` e `maul.ts`: as armas dos Firewalls e a cena de morte de cada um.
- `screams.ts`: o grito de cada susto, todos tirados de uma gravação só, com tom e caminho próprios.
- `hew.ts`: os tempos da martelada do Sentinel, usados pelo menu e pela abertura.

## Próximos passos

- Conversa por voz de proximidade: quem está longe se ouve baixo.

## Créditos

Criado por **Luís Otávio** ([@LuisOt4vio](https://github.com/LuisOt4vio)).

As imagens das memórias são quadros das cenas do próprio jogo. As texturas de base foram geradas com Higgsfield, e as vozes, com ElevenLabs. Portas, mecanismos, batidas e fundos foram montados a partir do pacote [Must Have Horror Sound Effects](https://yourpalrob.itch.io/must-have-horror-sound-effects), de YourPalRob; o pacote original não acompanha o projeto, porque a licença não permite redistribuir os arquivos soltos. As pessoas da história e do multiplayer, as fotos dos crachás, as assombrações e os movimentos delas partem da biblioteca [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox) (licença MIT, em `public/cast/LICENCA.txt`, `public/turma/LICENCA.txt` e `public/sustos/LICENCA.txt`), modificada para o jogo. Os murros no tanque e o soco no espelho são movimentos de gente de verdade: os dados usados neste projeto foram obtidos de [mocap.cs.cmu.edu](http://mocap.cs.cmu.edu), base criada com apoio da NSF EIA-0196217, livre para uso comercial. Os detalhes estão em `assets.json`, que ainda lista a origem das ilustrações antigas das memórias.

# ChessTal Desktop — diagrama de xadrez → FEN

> 🇺🇸 Read in English: [README.md](README.md)

Um pequeno aplicativo de desktop (Windows, feito com [Tauri 2](https://tauri.app)) que transforma a imagem de um
tabuleiro de xadrez em FEN (a notação textual de uma posição). Você solta uma imagem, cola um print com **Ctrl+V** ou
escolhe um arquivo, e o app mostra a grade detectada sobre a figura, desenha a posição reconhecida e entrega o FEN,
pronto para copiar ou abrir no Lichess.

O motor de reconhecimento é o [chesstal-rs](https://github.com/tuliovianna-lab/chesstal-rs) (Rust puro, com o modelo
embutido), usado aqui como biblioteca. O modelo em si está no Hugging Face:
[tuliovianna/chess-diagram-to-fen](https://huggingface.co/tuliovianna/chess-diagram-to-fen).

![O ChessTal Desktop lendo um diagrama de livro: a grade detectada em vermelho sobre a figura, o tabuleiro reconhecido e o FEN](docs/images/screenshot-result.png)

## Download

**[⬇ Baixe a versão mais recente](https://github.com/tuliovianna-lab/chesstal-desktop/releases/latest)**: Windows 10/11, 64 bits, gratuito e de código aberto.

| Arquivo | O que é |
|---|---|
| `ChessTal_<versão>_x64-setup.exe` | **Instalador** (recomendado): atalho no menu Iniciar e desinstalador; não pede senha de administrador |
| `ChessTal_<versão>_x64_portable.exe` | **Portátil**: um executável único, sem instalar |

Tudo roda no seu computador: sem conta, sem enviar imagens para servidor e sem precisar de internet (só o botão
opcional de abrir no Lichess usa a internet).

> O SmartScreen do Windows pode dizer que o app é de um editor desconhecido, porque ele não tem assinatura digital.
> Clique em **Mais informações → Executar assim mesmo**.

Quer testar na hora? Salve este [diagrama de exemplo](docs/images/demo-diagram.png) e solte no app.

## Como usar

1. **Solte** uma imagem no painel da esquerda, **cole** um print com **Ctrl+V** ou clique em *choose a file*.
2. Confira o resultado: a grade vermelha mostra onde o tabuleiro foi achado, e o painel da direita mostra a posição lida.
3. Ajuste a **vez de jogar** (a chavinha com o rei) e o **roque**, se precisar.
4. Clique em **Copy** para copiar o FEN, ou em **Lichess ↗** para analisar a posição lá.

Se alguma peça foi lida errado, clique no **lápis** para entrar no modo de edição e corrigir:

![Modo de edição: paletas de peças acima e abaixo do tabuleiro, a dama branca escolhida, borracha e lixeira](docs/images/screenshot-editor.png)

- Escolha uma peça na paleta e clique nas casas para colocá-la, ou arraste as peças.
- Para tirar uma peça, arraste-a para fora do tabuleiro, clique nela com o botão direito ou use a borracha.
- A lixeira limpa o tabuleiro, então dá para montar qualquer posição do zero.

## Recursos

- Arrastar e soltar, colar da área de transferência (Ctrl+V) ou escolher um arquivo (PNG, JPEG, WebP).
- Funciona com diagramas impressos, prints do chess.com/Lichess e posts de redes sociais (acha o tabuleiro dentro da
  imagem).
- A grade 8×8 detectada aparece em vermelho sobre a imagem, para você conferir o que foi lido.
- **Editor de posição** (o lápis liga e desliga) para corrigir erros do reconhecimento: escolha uma peça nas paletas acima e abaixo do tabuleiro e
  clique nas casas, ou arraste as peças (da paleta ou do próprio tabuleiro). Para apagar, arraste a peça para fora do
  tabuleiro, clique nela com o botão direito ou use a borracha. A lixeira limpa o tabuleiro para montar uma posição do
  zero.
- Vez de jogar numa chavinha com o rei branco/preto, e direitos de roque (sugeridos pela posição do rei e das torres).
- **Trocar de lado** (ícone ⇅): diagramas desenhados do lado das pretas são detectados sozinhos (pela posição dos reis e
  peões de cada cor) e lidos corretamente; este botão corrige o palpite. Ele muda o sentido em que os peões andam, e o
  FEN.
- **Girar tabuleiro** (ícone ↻) vira o tabuleiro inteiro (casas, peças e coordenadas juntos), como o botão de virar do Lichess. Só
  muda a visualização; o FEN continua o mesmo.
- Copiar o FEN ou abrir a posição no tabuleiro de análise do Lichess, na mesma orientação.
- O reconhecimento roda no próprio computador: ~70 ms para um tabuleiro recortado e ~300–600 ms quando é preciso achá-lo
  dentro de um print.

## Estrutura de pastas

```
chesstal-desktop/
├── index.html            # A página da janela (layout)
├── src/                  # Frontend (a parte visual, em TypeScript, sem framework)
│   ├── main.ts           # Entrada da imagem (soltar / colar / arquivo), chama o Rust, mostra o resultado
│   ├── board.ts          # Desenha o tabuleiro, as paletas do editor e a grade sobre a imagem
│   ├── editor.ts         # Editor de posição: clicar para pôr, arrastar e soltar, borracha
│   ├── fen.ts            # Monta o FEN, sugere o roque, detecta diagramas do lado das pretas, link do Lichess
│   └── styles.css        # Aparência
├── public/pieces/        # Peças em SVG do conjunto "cburnett" (licença BSD, veja o LICENSE.md lá dentro)
├── docs/images/          # Capturas de tela e o diagrama de exemplo usados neste documento
├── src-tauri/            # Backend (a parte em Rust)
│   ├── Cargo.toml        # Depende do chesstal-rs (fixado num commit)
│   ├── tauri.conf.json   # Janela, política de segurança e instalador
│   ├── capabilities/     # O que a página tem permissão de chamar
│   ├── icons/            # Ícones do app
│   └── src/
│       ├── main.rs       # Ponto de entrada
│       ├── lib.rs        # Inicia o Tauri e carrega o reconhecedor uma vez só
│       └── scan.rs       # O comando `scan_bytes`: bytes da imagem → 64 casas + grade
├── package.json          # Ferramentas do frontend (Vite, TypeScript, CLI do Tauri)
└── vite.config.ts        # Configuração do servidor de desenvolvimento
```

## Como funciona

1. A página lê a imagem como bytes crus e os manda ao Rust com `invoke("scan_bytes", bytes)`. Não há conversão para
   JSON (um formato de texto), então é rápido mesmo com prints grandes.
2. O `scan.rs` decodifica a imagem, chama o `chesstal::slice_board` (acha o tabuleiro e recorta as 64 casas) e o
   `PieceRecognizer::classify_board` (a rede neural), fora da thread da janela (para a tela não travar).
3. Devolve as 64 casas e as linhas da grade em frações da imagem, que a página desenha por cima da figura.
4. O FEN é montado na página. Por isso, mudar a vez de jogar, o roque, o lado do diagrama ou girar o tabuleiro não exige escanear de novo.

## Requisitos

- [Rust](https://rustup.rs) 1.88 ou mais novo e [Node.js](https://nodejs.org) 20 ou mais novo.
- Windows 10/11 (usa o WebView2, o motor de navegador que já vem no Windows).

## Como rodar e compilar

```bash
npm install          # uma vez: instala as ferramentas do frontend
npm run tauri dev    # abre o app em modo de desenvolvimento (recarrega ao salvar)
npm run tauri build  # versão final + instalador
```

A primeira compilação demora alguns minutos, porque compila o motor da rede neural. O instalador fica em
`src-tauri/target/release/bundle/nsis/` e o executável avulso em `src-tauri/target/release/`.

## Como atualizar o motor

A versão do motor está fixada em `src-tauri/Cargo.toml`:

```toml
chesstal = { git = "https://github.com/tuliovianna-lab/chesstal-rs", rev = "5d3a6ef", default-features = false }
```

Troque o `rev` por um commit mais novo do chesstal-rs e recompile.

## Licença

MIT. Veja [LICENSE](LICENSE). Imagens das peças: "cburnett", de Colin M. L. Burnett, licença BSD
([public/pieces/LICENSE.md](public/pieces/LICENSE.md)).

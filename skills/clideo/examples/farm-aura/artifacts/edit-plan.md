# Founder Aura — Keymatic (reel, 2026-11-04)

Autorização: Matheus pediu execução ponta a ponta ("Entenda, planeje, execute… faça!"); decisões registradas aqui.

## Formato
- 1080×1920, janela 16:9 de 1080×608 centrada (y 656–1264), barras pretas em cima e embaixo.
- Escolhido 16:9 (não 4:3): é o que a referência da startup faz e o que foi pedido. Não há fonte primária
  provando vantagem de alcance do letterbox; guias de terceiros dizem que 9:16 cheio performa melhor. Compensação:
  legenda e hook visual ficam nas barras, faixa usa a largura total.

## Referências medidas (clideo analyze)
- Startup (1793819688080): 33,9 s, 32 planos, mediana 0,72 s, 55 cortes/min, 100% fundo escuro, legenda
  pequena centralizada, P&B de arquivo, UI escura, logo no preto no fim, voz começando em 5,4 s.
- Inbox (1793819676247): kinetic type grande sobre arquivo, 61 planos, mediana 0,53 s.

## Voz
- ElevenLabs Eleven v4, voz "Will — Deep, Smooth and Affectionate" (pt-BR; a mais usada da biblioteca
  pt masculina, ~750 M caracteres/ano). Alternativas geradas: David (Gravelly), Victor Power.
- Plano Starter ativo → licença comercial. Roteiro em `script.txt`; transcrição confere com o roteiro.
- Cada frase posicionada no grid da música (silêncio só entre frases, nunca dentro de palavra).

## Música
- "Over" (Drake) instrumental, YouTube (Origin Instrumentals). 101,33 BPM.
- Drop da música (28,53 s) alinhado a "Comentou a palavra" (26,205 s no filme).
- Pausa "uau": música corta em 24,725 s ("construiu") com wash de reverb + throws de eco em colcheia na voz;
  volta no drop com sub-boom sintetizado + flash.
- "não para": música abafada (low-pass 450 Hz) 14,25–14,85 s + cauda de reverb na voz.
- Break do instrumental em 41,3 s pulado: emenda no compasso (38,045 s) para o refrão seguinte.
- Ducking por nível: voz 11–14 dB acima da música em toda fala.
- ATENÇÃO: música comercial — o Instagram pode silenciar; entregue também versão sem música.

## Color (DaVinci Resolve Studio 21.1.2 via MCP)
- Fonte: Sony a6700, S-Log3 / S-Gamut3.Cine (metadado XML da câmera).
- Grade de clipe (6 nós, DRX gerado): 01 LUT S-Log3/SG3.Cine → Cineon (Rec.709), calculado aqui ·
  02 WB-EXP (CDL por classe de plano) · 03 contraste + split (sombras frias, altas quentes) ·
  04 highlight roll com chave de luma (segura janelas) · 05 janela circular suave no sujeito ·
  06 densidade.
- Grade da timeline: Kodak 2383 D65 (emulação de cópia, LUT nativo do Resolve).
- CDL por classe: rostos, abertos/claros, telas, noite (close do olho, frio e dessaturado).
- No compositor: grão, halação, vinheta (acabamento), P&B noir, paper cut.

## Montagem (shots.json) — cortes no meio tempo da música
Hook: landing no notebook → olho (noite) → rajada com shutter (código, mãos, teclado, rosto) → digitação noir →
film burn → Apollo 11 em paper cut de jornal → Terra da ISS P&B → entrada no escritório → rosto → abre o Mac →
animação de comentários sem fim (relógio correndo) → time trabalhando, freeze P&B + pausa → DROP: landing
"Comentou a palavra" → DM no celular → logo na tela → mapa do Brasil → frente no notebook → rosto → plano aberto,
fade → morph do logo (ponto → círculo → balão → K → lettering) com glow de TV → tagline + "Comece de graça,
sem cartão de crédito."
Takes: sempre o último dos repetidos, nenhum take usado duas vezes (C0107 e C0108 são takes diferentes).

## B-roll de inspiração
NASA (domínio público): Apollo 11 Saturn V a 500 fps; Terra/ISS (crédito "Source: NASA" cortado pelo zoom).

## Legendas
SF Pro 38 px palavra a palavra; frases de impacto em Chamberi Semibold Italic 54 px; laranja #e86e2c em
madrugadas / não para / construir / construiu / Direct / Brasil / construção. Base y 1312, largura ≤ 600 px
(fora da coluna de botões). Hook visual nas barras de cima: "a parte que ninguém posta." (0,45–9,9 s).

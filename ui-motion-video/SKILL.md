---
name: ui-motion-video
description: Crea o revisa demos animados de apps, teasers de producto, historias y reels mediante una réplica HTML/CSS de la interfaz, proyección de fotogramas en Three.js, cámara con perspectiva y render determinista a MP4. Úsala para mostrar interacciones y resultados de una app en vídeo.
---

# Vídeos de producto con una interfaz animada

## Diseña una historia visual

Identifica el resultado que despierta curiosidad, la acción que lo produce y el canal de destino. Para una historia de expectativa como la de Granea, usa por defecto formato vertical 1080 × 1920, 30 fps, unos 20 segundos, sin pista de audio, nombre comercial, logo ni llamada a descargar. Así se puede añadir una canción en Instagram. En un lanzamiento con marca, adapta el cierre y el sonido al encargo.

Empieza con el resultado o una transformación reconocible. Mantén la misma foto y el mismo punto de interés al entrar al editor. Cada gesto debe explicar un cambio visible. Deja tiempo para leer el control y apreciar la foto después. Termina con una composición que conecte con el inicio al repetir el vídeo.

Para subir la energía usa desplazamientos con aceleración y frenado, acercamientos puntuales, recortes coordinados, fotos en abanico o un mosaico que converja en una imagen. Evita flashes, alternancias rápidas de color, pulsos repetidos de zoom y cambios de brillo del cuadro completo. Si hay música, sincroniza acciones significativas y deja pausas visuales.

## Construye la escena

- Contrasta pantallas con capturas actuales y código del producto. Superpón una captura a la réplica a igual escala para revisar tipografía, espaciado, iconos y estados. Usa fotos autorizadas y evita incluir datos personales.
- Separa interfaz, contenido y cámara. Recrea controles con HTML, CSS y SVG. Usa perspective, transform-origin y rotaciones para dirigir la mirada. Para una cámara 3D más compleja, proyecta las capas renderizadas como texturas en planos separados. Mantén nítidos el texto y el control activo.
- Implementa window.draw(t) con tiempo absoluto en segundos. Calcula desde cero la posición, selección, recortes, filtros, opacidades y visibilidad. Espera fuentes, imágenes y escenas anidadas antes de devolver cada cuadro. Evita depender del cuadro anterior, del reloj real o de aleatoriedad sin semilla.
- Prefiere renders reales del motor del producto para demostrar fidelidad. Si simulas los filtros o el disparo, indícalo al entregar. Comprueba que los cambios mostrados corresponden a funciones disponibles.

## Del DOM al espacio 3D

El flujo principal captura la interfaz 2D como PNG en cada instante t = índice / 30. El segundo pase usa ese PNG como textura sRGB en un plano de Three.js, lo proyecta con una cámara de perspectiva y aplica desenfoque según la distancia al foco. FFmpeg recibe las imágenes en orden, aunque las páginas se dibujen en paralelo. Para evitar duplicar la perspectiva, neutraliza los giros CSS del ejemplo cuando quieras dirigir toda la cámara desde Three.js.

1. Define planos con tiempos, gesto, objeto enfocado, resultado visible y transición. Anima el cursor en las coordenadas de la interfaz antes de proyectar. Si el encargo lleva audio, genera cada tic al cruzar una marca del dial con el mismo reloj virtual.
2. Usa SAVE_UI=1 solo en las pruebas para guardar el PNG previo a la proyección. Para comparar con una captura nativa, iguala el encuadre, densidad, foto y estado del control. Desactiva la cámara de la escena. Ejecuta `magick compare -metric RMSE nativa.png replica.png diferencia.png`. El código 1 indica diferencias. Revisa el mapa por regiones, corrige y repite. No afirmes fidelidad de píxel sin una referencia comparable.
3. Desde la carpeta de producción ejecuta `python3 -m http.server 8765 --bind 127.0.0.1` y abre `http://127.0.0.1:8765/studio.html`. Carga el PNG de prueba. Ajusta giro, inclinación, zoom, foco y apertura sobre la imagen fija. Traslada los valores a camera.mjs en orden temporal y comprueba los puntos intermedios. El estudio no guarda cambios automáticamente. Detén el servidor al terminar.
4. Mantén el formato del plano y el viewport alineados. Para otro formato adapta juntos render.mjs, studio.html, la resolución del shader y la escena. Evita bordes vacíos al girar. Usa apertura cero en planos frontales con texto pequeño.

## Renderiza y revisa

El ejemplo incluido reproduce el teaser de Granea. Desde la raíz del proyecto, copia las escenas y el estudio a una carpeta nueva de primer nivel para resolver las rutas de fotos y fuentes. Para otro producto sustituye los recursos y la interfaz. El ejemplo usa ig.html como montaje, ig-editor.html para cámara y ajustes, y stage.html para el editor de presets. La línea de tiempo del montaje determina qué fragmentos se ven.

```sh
skill=.agents/skills/ui-motion-video
out=$(mktemp -d ./teaser-XXXXXX)
cp "$skill"/assets/* "$out/"
echo '{"private":true}' > "$out/package.json"
pnpm --dir "$out" add three@0.187.0 playwright-core@1.66.1
pnpm --dir "$out" exec playwright-core install chromium --only-shell
SAVE_UI=1 node "$skill/scripts/render.mjs" "$out/ig.html" "$out/prueba.mp4" 20 0.5 3 7 12 15 17 19.9
node "$skill/scripts/render.mjs" "$out/ig.html" "$out/historia.mp4" 20
python3 "$skill/scripts/review.py" "$out/historia.mp4"
```

Usa Node, playwright-core, Chromium, FFmpeg, ffprobe y Python 3. El render busca playwright-core desde la carpeta de la escena o desde el directorio de ejecución. Si falta, instala con pnpm en la carpeta de producción aislada. Configura CHROME con la ruta del ejecutable si Chromium no está en la ubicación de Playwright. En Granea las fuentes Inter requieren las dependencias de apps/mobile.

Con tiempos adicionales el render solo genera imágenes de prueba. Inspecciona los cortes, la legibilidad a tamaño de teléfono y los márgenes de la plataforma. El render completo genera un MP4 silencioso. Para una variante con audio mezcla después y revisa duración y picos. Conserva versiones anteriores.

Abre el mosaico generado por review.py. Comprueba metadatos, continuidad y los instantes señalados. La detección de picos de luminancia media es orientativa y puede omitir destellos parciales. Revisa también los cambios de escena en movimiento. Corrige y vuelve a renderizar si hay saltos, recursos vacíos o rótulos cortados. Entrega el vídeo, identifica simulaciones y conserva las fuentes editables. Publicar requiere autorización.

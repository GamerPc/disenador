# Diseñador · Apik-Desing

**Página de presentación:** https://gamerpc.github.io/disenador/inicio.html · **App:** https://gamerpc.github.io/disenador/

Editor de diseño **gratuito** para la escuela y el trabajo: carteles, mapas mentales y conceptuales, diagramas de flujo, infografías, presentaciones con animaciones, plantillas de Derecho, logos, **páginas web y pantallas de apps** (con modelos 3D) y más. Exporta a PNG, JPG, PDF (con marcas de corte), PowerPoint, SVG, video MP4 y **página web HTML** con animaciones al hacer scroll, efectos al pasar el mouse y modelos 3D.

La carpeta `modelos/` tiene los modelos 3D de ejemplo (audífonos que se desarman y lata). Se cargan desde `https://gamerpc.github.io/disenador/modelos/`, así que deben quedar publicados en GitHub Pages.

El sistema tiene **dos versiones** que salen del mismo código:

| Versión | Dónde vive | Dónde se guardan los diseños |
|---|---|---|
| **Web** (`index.html`, `js/`, `config.js`) | GitHub Pages o cualquier hosting | En el navegador de cada persona (y como archivo descargable) |
| **Apps Script** (`apps-script/`) | script.google.com | En el Google Drive de cada persona |

---

## 1. Publicar la versión web en GitHub Pages (gratis)

### Opción fácil (sin instalar nada)
1. Crea una cuenta en **github.com** (o entra con la tuya).
2. Arriba a la derecha: **＋ → New repository**.
   - Nombre: por ejemplo `disenador`
   - Marca **Public** (GitHub Pages gratis necesita que sea público)
   - Pulsa **Create repository**.
3. En la página del repositorio pulsa **uploading an existing file**.
4. Arrastra **todo el contenido** de esta carpeta (los archivos `index.html`, `config.js`, `README.md`, `.nojekyll` y las carpetas `js`, `apps-script`, `fuente` y `.github`). Pulsa **Commit changes**.
   > Si tu explorador no muestra los archivos que empiezan con punto (`.nojekyll`, `.github`), activa “mostrar archivos ocultos”. Si no, no pasa nada: la app funciona sin ellos.
5. Ve a **Settings → Pages**.
   - En **Source** elige **Deploy from a branch**.
   - En **Branch** elige **main** y la carpeta **/ (root)** → **Save**.
6. Espera 1–2 minutos y recarga la página: aparecerá tu dirección, algo como
   `https://TU-USUARIO.github.io/disenador/`

### Opción con git (si ya lo usas)
```bash
git remote add origin https://github.com/TU-USUARIO/disenador.git
git branch -M main
git push -u origin main
```
Después activa **Settings → Pages** igual que en el paso 5.

### Cuando compren su propio hosting o dominio
La versión web son archivos estáticos: solo copia `index.html`, `config.js` y la carpeta `js/` a tu hosting (por FTP o el administrador de archivos) y listo. También puedes conectar un dominio propio a GitHub Pages en **Settings → Pages → Custom domain**.

---

## 2. Recibir donaciones

### Botón ❤ Apoyar dentro de la app
Abre **`config.js`** y pon tus enlaces en `url` (deben empezar con `https://`). Los que dejes vacíos no se muestran:

```js
{ nombre: 'Mercado Pago', icono: '💳', detalle: 'Tarjeta, OXXO o saldo', url: 'https://link.mercadopago.com.mx/tunombre' },
{ nombre: 'PayPal',       icono: '🅿', detalle: 'Desde cualquier país',  url: 'https://paypal.me/tunombre' },
```

Ideas de dónde sacar los enlaces (revisa los requisitos y comisiones de cada uno):
- **Mercado Pago**: crea un *link de pago* o una página de cobro desde tu cuenta.
- **PayPal**: crea tu enlace en **paypal.me**.
- **Ko-fi** (ko-fi.com): página para recibir “cafés”.
- **GitHub Sponsors**: se solicita desde tu perfil de GitHub; requiere aprobación.

En GitHub puedes editar `config.js` directamente: abre el archivo → ✏️ → cambia los enlaces → **Commit changes**. La página se actualiza sola en 1–2 minutos.

> **No pongas datos bancarios (CLABE, número de tarjeta) en el código**: el repositorio es público.

### Botón “Sponsor” en el repositorio
Edita **`.github/FUNDING.yml`**, quita el `#` de la línea que uses y pon tu usuario o enlace. GitHub mostrará un botón ❤ **Sponsor** en tu repositorio.

### En la versión de Apps Script
Los enlaces están al final de `apps-script/Index.html`, en el bloque `window.APIK_CONFIG = { ... }`. Cámbialos igual que en `config.js`.

---

## 3. Guardar en la nube (opcional, gratis con Firebase)

Sin esto, la versión web guarda los diseños **en el navegador** de cada persona. Con Firebase aparece el botón **☁ Entrar**: cada quien entra con su cuenta de Google y sus diseños, plantillas y kit de marca quedan en la nube (los ve en cualquier computadora o celular), y **Compartir** crea un enlace que cualquiera puede abrir.

1. Entra a **console.firebase.google.com** → **Crear un proyecto** (por ejemplo `disenador-apik`). Google Analytics no es necesario.
2. **Compilación → Authentication → Comenzar → Google → Habilitar** → elige tu correo de asistencia → **Guardar**.
3. En **Authentication → Configuración → Dominios autorizados** agrega `gamerpc.github.io` (y tu dominio propio, si lo conectas).
4. **Compilación → Firestore Database → Crear base de datos** → ubicación `nam5` o la más cercana → **modo de producción**.
5. En **Firestore → Reglas**, borra lo que hay, pega el contenido del archivo **`firestore.rules`** de este repositorio y pulsa **Publicar**. Cada vez que este archivo cambie (por ejemplo, al agregar el modo escuela y el trabajo en equipo), vuelve a copiarlo y publicarlo. Cuando una versión cambie a invitaciones privadas, primero publica la app nueva y después sus reglas. Los grupos antiguos mostrarán al maestro el botón **«Renovar código para proteger el grupo»**; al usarlo, los códigos anteriores dejan de funcionar.
6. **⚙ Configuración del proyecto → Tus apps → `</>` (Web)** → ponle un nombre → **Registrar app**. Copia los datos que aparecen en `firebaseConfig`.
7. Abre **`config.js`** y cambia `firebase: null,` por tus datos, por ejemplo:
   ```js
   firebase: { apiKey: 'AIza…', authDomain: 'disenador-apik.firebaseapp.com', projectId: 'disenador-apik', appId: '1:…:web:…' },
   ```
   Estos datos **no son secretos** (Google los diseñó para ir en la página); lo que protege los diseños son las reglas del paso 5: cada persona solo puede ver y cambiar lo suyo.
8. Guarda el cambio (commit). En 1–2 minutos aparece **☁ Entrar** en la barra.

El plan gratuito (Spark) alcanza para empezar: 1 GB de almacenamiento y 50,000 lecturas al día. Firebase no pide tarjeta para este plan.

---

### Funciones que usan la nube
- **🎓 Escuela** (`fuente/escuela.js`): grupos con código, actividades con plantilla, entregas y calificaciones. Datos en `grupos/…`.
- **👥 Equipo** (`fuente/equipo.js`): edición al mismo tiempo (cada elemento del diseño es un documento en `equipos/{id}/objetos`), quién está conectado y comentarios.
- Solo existen en la versión web (la de Apps Script guarda en Drive).

## 4. App instalable

La versión web se puede **instalar** como app (botón **📲 Instalar**, o en el celular: menú ⋮ → *Instalar app*; en iPhone: Compartir → *Agregar a inicio*). Abre aunque no haya internet y avisa cuando hay una versión nueva.

---

## 5. Importante sobre la versión web

- Sin la nube (sección 3), los diseños se guardan **en el navegador** de cada persona. Si borra los datos del navegador o cambia de computadora, no los verá.
- Por eso en **📂 Abrir** están los botones **⬇ Descargar este diseño** (archivo `.apik.json`) y **📂 Abrir un archivo**: sirven como copia de seguridad y para pasar diseños a otra computadora.
- **Compartir** en la versión web descarga el diseño como archivo para mandarlo por WhatsApp o correo.
- Las exportaciones (PNG, PDF, PowerPoint, video) se descargan directo a la computadora.

---

## 6. Versión de Google Apps Script (con Google Drive)

1. En **script.google.com** crea un proyecto.
2. Pega `apps-script/Code.gs` en `Código.gs`.
3. Crea un archivo HTML por cada archivo de `apps-script/` (`Index`, `Estilo`, `Codigo1`, `Codigo2`… todos los que haya) con **exactamente** ese nombre y pega su contenido.
4. **Implementar → Nueva implementación → Aplicación web**
   - Ejecutar como: **Usuario que accede a la aplicación web**
   - Quién tiene acceso: **Cualquier persona con una cuenta de Google**

---

## 7. Cómo se actualiza el sistema (para quien programa)

El código está ordenado por partes en **`fuente/partes/`**:

| Archivo | Qué tiene |
|---|---|
| `pagina.html` | El esqueleto de la pantalla: barra, pestañas, paneles y ventanas |
| `estilos.css` | Todos los estilos (colores, tamaños, modo celular) |
| `codigo/01-….js` a `codigo/99-pestanas-e-inicio.js` | El programa, una parte por tema: lienzo, texto, plantillas, exportar, presentaciones, 3D, etc. Se juntan en orden de número. `99` siempre va al final porque arranca la app |

Para cambiar algo, edita la parte que corresponde. Para agregar una función nueva, crea `codigo/NN-mi-funcion.js` con un número antes del 99.

Después de cambiar algo:
```bash
python3 fuente/construir.py
```
Eso junta las partes en `fuente/Index.completo.html` y genera **las dos versiones** (`index.html` + `js/` y la carpeta `apps-script/`). Luego sube los cambios (commit) y GitHub Pages se actualiza solo.

Para que una parte nueva se conecte con lo que ya existe, sin tapar código de otras partes:
- **Panel de propiedades:** `alActualizarPanel(function(){ … })` se ejecuta cada vez que cambia lo seleccionado.
- **Nuevo formato para exportar:** `FORMATO('miFormato').descargar = async function(){ … }` (también `.vista` y `.drive`), y agrega su opción al menú `eFormato`.

`construir.py` también revisa que no haya funciones con el mismo nombre (una taparía a la otra), parte el código en archivos pequeños para Apps Script y pone una huella (`?v=…`) a cada archivo para que el navegador siempre cargue el más nuevo.

Prueba rápida (necesita Python con Playwright): `python3 pruebas/humo.py` abre la app sin internet de por medio, revisa que no haya errores y que las plantillas y la exportación funcionen.

Pruebas de reglas de Firestore (necesitan Node.js y Java 21 o posterior): desde `pruebas/firestore/`, ejecuta `npm install` y `npm test`. La suite usa el emulador local y no requiere conectarse a Firebase ni modificar una base real.

---

## Licencia

Aún no se ha elegido una licencia. Mientras no agreguen un archivo `LICENSE`, el código es de sus autores y nadie más puede reutilizarlo legalmente. Si quieren que otros puedan usarlo y mejorarlo, pueden agregar una (por ejemplo MIT o GPL) desde GitHub: **Add file → Create new file → `LICENSE` → Choose a license template**.

## v0.5.0: transiciones entre capas y 20 transiciones nuevas

- Entre dos capas pegadas en la misma línea (por ejemplo, después de «✂ Dividir») sale el rombo ◇ en la línea de tiempo: tocarlo abre Transiciones para esas capas. La transición se hace dentro del espacio que ocupan las capas.
- 20 transiciones nuevas (33 en total), para la pista de Video y para capas: Deslizar ↓, Empujar → ↑ ↓, Barrido ← ↑ ↓, Barrido diagonal, Persianas, Persianas verticales, Reloj, Rombo, Corazón, Estrella, Mancha de tinta, Puertas, Abrir arriba y abajo, Pixelar, Rebote y Zoom hacia adentro.
- «Usar en todos los cortes» y «Quitar todas» también cuentan los cortes entre capas.
- «Aparecer y desaparecer suave» ya no parpadea en el corte entre dos capas pegadas.

## v0.4.1: «Dividir» y la papelera funcionan con capas

- El botón «✂ Dividir» y la papelera de arriba quedaban conectados a la versión original (solo la pista de Video): con una capa elegida no hacían nada. Ahora dividen y quitan capas.
- Con varias capas elegidas, «Dividir» corta todas las que toca la línea roja.

## v0.4.0: varias capas a la vez, y sin encimarse en la misma línea

- Elegir varias capas: Ctrl/⌘ + clic suma o quita, Mayús + clic elige un rango, y tocar «Capa N» elige toda la línea. Se arrastran juntas.
- Panel «N capas elegidas»: duración de cada una, «⏩ Juntarlas» (una tras otra sin huecos), «⏱ A la línea roja», tamaño, posición, transparencia, forma, borde, sombra, aparecer suave, cambiar de línea y quitarlas todas (también con la papelera o Suprimir).
- En una misma línea las capas ya no se enciman: al moverlas brincan al hueco libre más cercano, al alargarlas topan con la de al lado, y si algo queda encimado (proyectos viejos) lo de después se recorre. Encimar es solo entre líneas distintas.

## v0.3.0: acomodar lo de adentro de la forma y enfocar la cara

- En Editar de una capa, el recuadro «Lo que se ve adentro»: Acercar, Izq. ↔ der., Arriba ↕ abajo y «↺ Centrar». Lo de adentro siempre cubre la forma (no se ven orillas vacías).
- «✋ Acomodar con el mouse» (o doble clic en la capa): arrastrar mueve lo de adentro y no la capa; la rueda del mouse acerca o aleja.
- «🙂 Enfocar mi cara»: busca el rostro y lo centra un poco arriba, con acercamiento automático. Usa MediaPipe Face Detection (Apache-2.0), que se descarga de jsDelivr solo la primera vez (unos 6 MB) y corre en el equipo.
- «Seguir mi cara si me muevo» (videos): revisa el video completo y el encuadre sigue la cara, suavizado para que no tiemble.

## v0.2.1: las capas se ven aunque la pista de Video esté vacía

- El video dura lo que la pista principal o hasta donde llegue la última capa (lo más largo). Antes, sin nada en la pista de Video, medía 0:00, el letrero «Tu video empieza aquí» tapaba las capas y no se podía reproducir ni exportar.
- Después de que termina la pista principal, las capas siguen sobre fondo negro.
- Las miniaturas de todas las capas (por ejemplo, cada página de un PDF) se cargan solas en la línea de tiempo.

## v0.2.0: formas para meter el video adentro

- Las capas encima del video ahora pueden ir dentro de 14 formas: rectángulo, esquinas redondas, círculo, píldora, corazón, estrella, hexágono, triángulo, rombo, ventana (arco), nube, globo de diálogo, gota y mancha.
- «⭕ Como burbuja en la esquina» deja la capa en un círculo con borde abajo a la derecha, como la cámara.
- Recorte (como es el archivo, cuadrado, vertical u horizontal), «Acercar adentro» y color del borde.
- La burbuja de la cámara también puede usar esas formas (corazón, estrella, nube…).

## Número de versión

Desde la v0.1.110 la versión sigue el formato **MAYOR.MENOR.PARCHE** (versionado semántico):

- **MAYOR** (el primer número): cambios grandes que cambian la forma de usar el Diseñador o rompen lo anterior.
- **MENOR** (el segundo): funciones nuevas que no rompen nada.
- **PARCHE** (el tercero): arreglos y mejoras pequeñas.

Las versiones de abajo (v1 a v110) usaban un solo número; la v110 equivale a la v0.1.110.

## v110: borrar archivos que se usan en un video

- Antes, si los archivos marcados estaban dentro de un video (el abierto o uno de «Mis videos»), no se borraba nada y solo salía un aviso pequeño.
- Ahora sale una ventana que dice en qué video se usa cada archivo, con «Borrar solo los libres» y «Borrar todos». Borrar todos también los quita de esos videos (las diapositivas se quedan, sin la grabación).

## v109: borrar varios archivos de una vez

- En «Mis archivos» del estudio de video, «☑ Seleccionar» pone casillas: se marcan uno por uno o «Marcar todos», y «🗑 Borrar (N)» los quita juntos con una sola pregunta.
- Los archivos que usa tu video (clips, capas, música, cámara, voz limpia, diapositivas) o algún video de «Mis videos» no se borran, y se avisa cuántos se quedaron.

## v108: capas encima del video (líneas como en Canva)

- «＋ Agregar línea» en la línea de tiempo crea capas encima del video principal. En cada línea van fotos, videos, páginas de PDF o diapositivas de PowerPoint (cada página dura 5 s, una tras otra).
- Para agregar: el ＋ de cada línea, arrastrar archivos a la línea, «⧉ Encima» o arrastrar desde «Mis archivos», o el botón «⧉ Poner encima del video» en Subir.
- En la vista previa se arrastran para moverlas y se cambia su tamaño con el cuadrito de la esquina. En la línea de tiempo se mueven, se recortan por las orillas y se pasan a otra línea.
- En Editar: cuándo aparece y cuánto dura, tamaño, 9 posiciones rápidas, pantalla completa, transparencia, forma (normal, esquinas redondas, círculo), borde, sombra, aparecer suave, y volumen para los videos.
- La línea de más arriba se ve por encima de las demás; los textos siempre quedan al frente. «Dividir» y la papelera también sirven con capas. Todo sale al exportar.

## v107: al recargar sigues donde estabas, y «Mis videos»

- F5 ya no te manda a la página de inicio: vuelves al editor con tu diseño, o al estudio de video con tu video en el mismo segundo. Al abrir la app de nuevo (otra pestaña o ventana) sí sale el inicio.
- El borrador del diseño ya no se pierde cuando tiene muchas fotos: si no cabe en el almacén chico del navegador (localStorage, unos 5 MB) se guarda en IndexedDB.
- El botón «Video» pregunta: seguir con el video que tenías, empezar uno nuevo, o hacer un video con las páginas de tu diseño. El video anterior se guarda en «📁 Mis videos» (botón junto al nombre del video) para volver a abrirlo.

## v106: los videos exportados ya se escuchan en todos los reproductores

- Chrome en Windows dice que puede grabar MP4 con audio AAC, pero entrega un archivo vacío; el MP4 que sí graba lleva el audio en Opus, y el reproductor de Windows, varios celulares y editores lo abren sin sonido.
- Ahora el MP4 se arma dentro de la página: el navegador codifica el video (H.264) y el audio (AAC) con WebCodecs, y `js/mp4-muxer.js` (mp4-muxer 5.2.2, licencia MIT) los junta. Suena en Windows, WhatsApp, iPhone y Android.
- Si el navegador no tiene esas herramientas, se usa la grabadora de siempre; de respaldo va primero WebM y al final los MP4 con AAC.
- Si un formato no ha grabado nada a los 3 segundos, se cambia en ese momento al siguiente (antes esperaba al final del video).
- El audio del estudio trabaja siempre a 48 kHz (algunos audífonos Bluetooth dejaban la compu en 16 kHz).

## v105: exportar en 1080p funciona en cualquier compu (reintenta solo con otro formato)
- El MP4 se pedía con H.264 nivel 3.1 (`avc1.42E01F`), que solo llega a 720p. Con 1080p, algunas tarjetas de video lo rechazan y la grabadora se detiene apenas empieza. Para 1080p ahora se prueba primero H.264 nivel 4 (`avc1.640028`, `4d0028`, `42E028`).
- Si un formato falla al empezar, la exportación **reintenta sola** con el siguiente (otras variantes de MP4 y luego WebM VP9/VP8), sin que la persona haga nada. El aviso dice qué falló.
- Al ajustar el lienzo ya no cambia de tamaño dos veces (720p → 1080p), y nunca cambia mientras se exporta.

## v104: el video sí se descarga al terminar y «Cancelar» responde al momento
- Al terminar (o al cancelar) se esperaba el aviso «ya me detuve» de la grabadora del navegador. Si esta se había detenido sola antes (por memoria o por el códec), el aviso nunca llegaba: la barra se llenaba y no descargaba nada, y «Cancelar» no hacía nada. Ahora:
  - si la grabadora ya estaba detenida, sigue al momento (y como último recurso, a los 4 s);
  - si se detiene a la mitad, se descarga lo grabado hasta ahí y lo avisa;
  - **Cancelar** cierra la ventana al instante.
- Si no se grabó nada, avisa y sugiere Calidad «Normal (720p)».
- Probado: exportación completa de 4 min 8 s en 1080p con dos partes, transición y ruido quitado; cancelar a la mitad; y la grabadora deteniéndose sola.

## v103: la exportación de video ya no se traba
- **Ventana oculta o tapada:** cuando cambias de pestaña, minimizas Chrome o lo tapa otra ventana, Chrome deja de dibujar cuadros y la exportación se quedaba en «0:00 de …». Ahora se **pausa sola** con el aviso «⏸ en pausa: regresa a esta ventana para que siga» y **sigue sola** al volver, sin saltarse partes.
- **Transiciones:** si no se podía preparar el cuadro de una transición, se reintentaba sin fin y la reproducción nunca empezaba (o la exportación terminaba vacía). Ahora se intenta una vez y la transición usa el cuadro en vivo.
- Si el avance se queda quieto más de 8 segundos con la ventana visible, lo avisa y sugiere cancelar y volver a exportar.

## v102: el fondo difuminado ya no le quita nitidez a la persona, y videos en 1080p
- **Fondo detrás de la persona sin perder calidad:**
  - El cuadro se arma a la resolución original del video (hasta 1920; antes el máximo era 1280).
  - El recorte es firme: donde hay persona se usa el 100 % de la imagen original y solo la orilla queda suave. Además se suaviza entre cuadros para que no parpadee.
  - Medido en la zona de la cara y el cabello: antes se conservaba el 55 % de la nitidez, ahora el 100 %.
- **Calidad del video** (junto a «Formato»): **Alta (1080p)**, que ya viene elegida, o Normal (720p).
  - Alta: 1920×1080 horizontal o 1080×1920 vertical, a 12 Mbps (antes 1280×720 a 6 Mbps).
  - Se recuerda la elección. Los textos se ajustan solos.

## v101: difuminar o quitar el fondo detrás de la persona (video y burbuja)
- `83d-fondo-de-la-persona.js`, en ✎ Editar de un clip de video:
  - **🧍 Fondo detrás de ti:** Original, **Difuminar** (con «Cuánto»), **Color** (6 colores o uno propio) o **Imagen** (una de «Mis archivos» o «⬆ Subir imagen»).
  - **🧍 Fondo de tu burbuja:** las mismas opciones, más **«Solo yo»**: quita el fondo y el círculo, y quedas recortada sobre la diapositiva o la pantalla.
  - «Usar este fondo en todos mis clips».
- Usa MediaPipe Selfie Segmentation (Google, Apache-2.0) en el navegador: el video no se sube a ningún lado. La primera vez descarga unos 6 MB desde jsDelivr.
- El recorte se calcula unas 15 veces por segundo y se reusa entre cuadros. Se ve en la vista previa y sale igual en el video exportado.

## v100: cámara del teléfono desde datos móviles u otra red (relé propio)
- Los relés TURN gratuitos sin cuenta ya no funcionan: se revisó desde la red de la autora con todos los puertos, y el Open Relay estático y el clásico no dieron ningún candidato de relé. Se quitaron.
- Nuevo apartado en el panel del teléfono: **«🌐 ¿Tu teléfono usa datos o está en otra red?»**:
  - Trae los pasos para sacar la clave gratis de Open Relay (Metered, 20 GB al mes).
  - Se pega el enlace `…/turn/credentials?apiKey=…` (o el arreglo «ICE Servers») y se toca «Guardar y probar». Ahí se revisa que el relé responda y se genera un código nuevo.
  - La clave se guarda solo en ese navegador (`localStorage: disenador_rele`); nunca va en el código público.
  - El teléfono recibe los datos del relé dentro del código QR, después del `#`, así que nunca llegan a ningún servidor.
- «🔍 Revisar mi red» abre ese apartado cuando el relé no está.

## v99: «Cancelar» ya no se traba y botón «🔍 Revisar mi red»
- Al cancelar el código del teléfono, la ventana de diapositivas lo volvía a abrir sin parar. Ahora solo se abre con «📱 Mostrar el código». También hay botones «Usar la cámara de la compu» y «Solo mi voz».
- **🔍 Revisar mi red** (en el panel del teléfono) revisa paso por paso:
  - internet;
  - el servidor para encontrarse (nube);
  - la red local;
  - la conexión directa (STUN);
  - el relé (TURN).

  Al final dice si el problema es de la red de la compu o del lado del teléfono, y qué hacer.
- La página del teléfono muestra en qué paso va (1 de 3, 2 de 3, 3 de 3) y, si tarda más de 25 s, qué revisar.

## v98: la cámara del teléfono conecta aunque la red no deje la conexión directa
- La compu y el teléfono ahora también pueden conectarse por un **relé de internet** (TURN, Open Relay de Metered, gratuito, con autenticación estática calculada en el navegador). Antes solo había conexión directa (STUN), que falla con datos móviles, Wi-Fi de invitados o de escuela, routers que aíslan los equipos o VPN. Si la directa funciona, se sigue usando la directa.
- Opcional en `config.js`: `meteredApp` + `meteredKey` (cuenta gratis de Metered, 20 GB/mes) o `turn: [...]` con servidores propios.
- Mensajes claros: «Conectando…», «✓ Conectado» (avisa si va por el relé) y, si falla, qué revisar, el botón «↻ Intentar otra vez» y «Otra forma»: usar el teléfono como cámara de la compu (Enlace Móvil de Windows 11, Cámara de Continuidad de Mac, Camo, DroidCam o Iriun). Esa cámara aparece en la lista «📷 Cámara».
- Se espera un poco más (4 s) a reunir las rutas de conexión, para no perder las del relé.

## v97: ver cómo quedó cada diapositiva, elegir cámara (o la del teléfono) y «Mis archivos» acomodado
- **▶ Ver cómo quedó:** al grabar una diapositiva aparece este botón. Muestra la diapositiva con tu burbuja y tu voz (la limpia, si quitaste el ruido), tal como saldrá en el video. Junto a él está «Volver a grabar». Esc o Espacio detienen la vista previa.
- **Selector de cámara:**
  - Opciones: la cámara de esta compu, cualquier otra cámara conectada (por ejemplo una USB), **📱 la cámara de mi teléfono** o «sin cámara (solo mi voz)». La elección se recuerda.
  - Con el teléfono se abre el código QR (ahora encima de la ventana) y, en cuanto se conecta, su imagen se usa para la burbuja.
- **Selector de micrófono.**
- **Si la cámara no enciende,** ya no se apaga sola la opción. Sale un aviso con la causa (sin permiso, ocupada por otra app, no hay cámara) y los botones ↻ Reintentar, 📱 Usar mi teléfono y Solo mi voz.
- **«Mis archivos»:** los nombres largos ya no hacen que la cuadrícula se salga del panel.

## v96: grabar por diapositivas (PowerPoint o PDF), cortar en partes y quitar ruido de fondo
- **Grabar por diapositivas** (`83c-grabar-por-diapositivas.js`). Se abre desde la tarjeta «Mis diapositivas + cámara» en 🎥 Grabar, desde ⬆ Subir o desde 🖼 Mi diseño:
  - Sube tu PowerPoint (.pptx) o PDF, o usa las páginas de tu diseño. Las diapositivas ocultas se saltan.
  - ● Grabar esta diapositiva, ❚❚ Pausa / ● Seguir, ↺ Repetir, ■ Terminar parte y «Siguiente diapositiva ▶». Este último guarda la parte y sigue grabando la siguiente sin parar.
  - Cada diapositiva queda como un clip, en orden, con tu cámara en una burbuja (o solo tu voz). Si vuelves a grabar una diapositiva, se reemplaza solo esa.
  - Las notas del orador del PowerPoint (o las notas de tu diseño) salen a un lado como apuntador.
  - Medidor del micrófono y tira de miniaturas con ✓ y la duración de lo ya grabado.
  - Teclas: → / AvPág siguiente, ← / RePág anterior, Espacio pausa, Enter grabar, Esc terminar. Funciona con presentadores (clickers).
- **Lector de PowerPoint y PDF** (`83a-leer-powerpoint-y-pdf.js`), todo en el navegador:
  - Fondos, patrón y diseño heredados, colores del tema, textos con viñetas y numeración, formas y formas libres, degradados, imágenes con recorte, tablas, grupos, líneas y notas.
  - El PDF sale idéntico. Si un PowerPoint usa letras o efectos especiales, «Guardar como PDF» da el resultado exacto.
- **Cortar en partes en cualquier grabación** (pantalla, cámara, pantalla + cámara, presentación):
  - Nuevos botones ✂ Cortar parte (lo grabado queda como un clip y se sigue grabando) y ↺ Repetir (borra esa parte y vuelve a empezarla) junto a ❚❚ Pausa.
- **Quitar ruido de fondo** (`83b-quitar-ruido-de-fondo.js`):
  - Resta espectral: aprende el ruido de los momentos en silencio y lo quita de todo el audio. Quita ventilador, zumbidos y tráfico, y corta los retumbos graves.
  - Casilla «🎧 Quitar ruido de fondo al terminar» al grabar.
  - En ✎ Editar: botón con fuerza Suave, Normal o Fuerte, «Quitar ruido en todos los clips» y una casilla para comparar con el original.
  - El sonido limpio se guarda aparte: el original no se pierde. Se usa al reproducir y al exportar.

## v95: 50 formas nuevas (108 en total), con más nubes y globos
- **Nubes y globos (16):** nube larga, nube chica, nube redonda, nube con lluvia, nube con rayo, sol con nube, globo cuadrado, globo con cola a la derecha, globo con cola arriba, pensamiento esponjoso y letrero.
- **Básicas (27):** triángulo invertido, heptágono, decágono, esquinas cortadas, hoja doblada, cilindro y boleto.
- **Estrellas (14):** de 7 y 10 puntas, estrella delgada, estrella fugaz, chispas y sello ondulado.
- **Flechas (16):** delgada, con muesca, diagonal, arriba y abajo, en cruz, en U, circular y chevrón doble.
- **Símbolos (20):** casa, corona, diamante, fuego, bandera, nota musical, lupa, signo de admiración, menos e igual.
- **Decoración (15):** zigzag, línea ondulada, pincelada, cinta con pliegues, etiqueta colgante, banderines, confeti y burbujas.
- Todas se encuentran con el buscador (con sinónimos) y las líneas se pegan a su contorno real. En las formas de varias piezas (nube con gotas, confeti, lupa…) la línea ya no se pega al hueco entre piezas. Probado: 104 formas × 8 direcciones × 3 tipos de línea.

## v94: la línea llega también al fondo de las curvas
- La punta sigue de frente hasta topar con la figura, aunque esté al fondo de una curva (por ejemplo, el centro de la curva de la luna) y no solo en las puntas.
- Recta: donde la línea entra a la figura (si pasa por un hueco, sigue rumbo al centro).
- Codo y curva: derecho (horizontal o vertical) hasta topar con la figura.
- Solo si no topa con nada se usa el punto más cercano del borde. Se volvieron a probar los 1296 casos.

## v93: líneas pegadas también en figuras huecas o con picos
- Luna, arco, marco, rayo y otras figuras huecas: si la línea no encuentra el borde camino al centro (porque ahí no hay figura), se pega al punto del contorno más cercano. Ya no queda flotando.
- Se probaron las 54 formas desde 8 direcciones con línea recta, con codo y curva (1296 casos): en todos la punta toca la figura.

## v92: las líneas tocan la figura de verdad, no su rectángulo
- `99-lineas-tocan-la-figura.js`: cada figura usa su contorno real (nube, estrella, círculo, globo, triángulo, cuadro redondeado, flechas, corazón, formas de Mapas e íconos; en los stickers hechos de varias piezas usa la silueta que las envuelve). La punta de la línea llega justo a ese borde y no al rectángulo que la rodea.
  - En líneas rectas, la punta queda donde la línea entra a la figura.
  - En líneas con codo o curvas, la línea llega derecha hasta el borde.
- Las líneas que ya estaban puestas se acomodan solas al abrir el diseño.

## v91: las líneas se pegan a las figuras y se pueden mover ya pegadas
- `99-lineas-se-pegan.js`:
  - **Imán**: si sueltas la punta de una línea cerca de una figura, aunque quede un poco afuera (36 px en pantalla), se pega a la más cercana y la sigue cuando mueves la figura.
  - Si arrastras una línea suelta completa y una punta queda junto a una figura, esa punta se pega sola.
  - **Mover una línea ya pegada**: la arrastras (sin mover las figuras), las figuras donde va a caer se marcan en rosa y al soltarla se vuelve a pegar en el nuevo lugar. Puede ser otro lado de la misma figura u otra figura. Si no hay figura cerca, queda suelta.
  - La «Línea» del panel Formas ahora tiene puntas que se arrastran y se pegan.
  - En nubes, óvalos y globos redondos la punta toca el borde curvo.
  - Las líneas sueltas ya no se corren unos píxeles cada vez que las arrastras.
  - Con una línea seleccionada ya no aparecen «Unir» ni «Girar» en la barra de abajo. Los puntos de las puntas son un poco más grandes.

## v90: formas por categoría, buscador y figuras nuevas (nube, globos de diálogo…)
- `99-formas-por-categoria.js`:
  - El panel «Formas» tiene un buscador («nube», «globo», «flecha», «palomita»…). Entiende plurales y palabras sin acento; Enter pone la primera forma que encuentra. Si no hay ninguna, ofrece «Buscarla en íconos».
  - Botones de categoría: Todas, Básicas, Estrellas, Flechas, Nubes y globos, Símbolos y Decoración.
  - 58 formas. Las nuevas: óvalo, triángulo recto, rombo, pentágono, octágono, trapecio, paralelogramo, píldora, marco cuadrado, cuarto de círculo, arco, cruz, estrellas de 4, 6 y 8 puntas, destello, explosión, sol, flechas izquierda, arriba, abajo, doble y curva, chevrón, flecha etiqueta, nube, globo de diálogo, globo redondo, globo de pensamiento, grito, palomita, tache, rayo, luna, hoja, flor, ubicación, cinta y banderín.
  - En modo sencillo (y mientras buscas) cada forma muestra su nombre.

## v89: líneas desde la barra de arriba, al estilo Canva pero más fácil
- Se quitaron los círculos «+» alrededor de las figuras.
- `99-linea-en-la-barra.js`:
  - En la barra de arriba de una figura hay un botón **«Línea»**. Lo tocas, aparece un aviso («Toca la figura que quieres unir, o un espacio vacío para una idea nueva») y una guía punteada sigue al cursor. Al tocar otra figura se unen; en un espacio vacío nace una idea conectada. Esc o «Cancelar» para salir.
  - Con una línea seleccionada, la barra de arriba muestra botones con dibujo y menús que caen debajo: color (12 colores y más), grosor (5 tamaños y barra), punta al inicio, punta al final (dibujos de cada punta), tipo (recta, con ángulo de 90° o curvada), trazo (sólida, guiones o puntos), texto en la línea, invertir y «Favorito» (usar este estilo en las líneas nuevas). En modo sencillo cada botón lleva su nombre.
  - En el celular, la fila de botones grandes tiene «Línea».
- La ayuda de la primera vez ahora explica el botón «Línea».

## v88: líneas fáciles en mapas mentales y cualquier plantilla
- Los círculos «+» para conectar ahora salen también en modo sencillo y en nubes, stickers e imágenes. No salen en los adornos chiquitos. Clic: nueva idea conectada. Arrastrar hasta otra figura: las une.
- `99-lineas-faciles.js`:
  - Con dos cosas seleccionadas (Mayús + clic) aparece **«Unir»** en la barra (y «Unir con línea» en el celular) para unirlas con una línea en un toque.
  - Al soltar una línea, «atrapa» la figura aunque la sueltes hasta 18 px afuera.
  - Las ideas nuevas salen del tamaño y estilo de sus hermanas (no del tamaño de la idea central) y en un lugar libre, sin encimarse.
  - La primera vez que seleccionas una figura, una ayuda corta explica los «+». En modo sencillo, la ayuda menciona «Unir».

## v87: mover un solo cuadro de la tabla sin que todo «se vuelva loco»
- `99-tablas-celda-sola.js`: con un cuadro seleccionado (2º clic), arrastrarlo mueve **solo ese cuadro** con su texto.
  - En cuanto empiezas a arrastrarlo sale de la tabla, así la tabla no lo «persigue» ni se mueve toda (eso era lo que la desacomodaba). Queda al frente, como cuadro independiente.
  - Si lo sueltas otra vez en su lugar, regresa a la tabla. Agrandarlo desde una esquina no lo saca: ajusta su fila o columna.
  - Con varios cuadros (Mayús + clic), sus textos los siguen al moverlos.
  - Mientras un cuadro está seleccionado, el clic le llega al cuadro y no a su texto, para que sea fácil de agarrar.
- `99-tablas-mover-y-tamano.js`: se quitó «arrastrar un cuadro mueve toda la tabla». Para mover la tabla completa: 1er clic y arrastrar. «Alinear» con cuadros seleccionados alinea esos cuadros.

## v86: tablas que se mueven, crecen y se alinean como una pieza; inicio completo como principal
- `99-tablas-mover-y-tamano.js`:
  - Con la tabla seleccionada hay manijas: esquinas para agrandar o achicar, lados para hacerla más ancha o alta. El tamaño se guarda en las celdas al soltar.
  - Arrastrar desde un cuadro seleccionado mueve toda la tabla.
  - «Alinear» acomoda la tabla entera en la hoja (antes encimaba las celdas). «Distribuir» no desarma la tabla.
  - En el celular, la tabla tiene «Más grande», «Más chica» y «Centrar».
- `99-tablas-celda-sola.js`: tocar el texto de un cuadro ya seleccionado abre la escritura **al soltar** sin arrastrar, así arrastrar no la abre por error.
- `99-inicio-completo-siempre.js`: la página de inicio completa (buscador, «Empieza en blanco», atajos y todas las plantillas) es la principal también en modo sencillo. No se muestra el paso guiado de «opciones fáciles». El modo sencillo sigue simplificando el editor.

## v85: seleccionar un solo cuadro de una tabla
- `99-tablas-celda-sola.js`, que funciona como en Canva:
  - **1er clic:** la tabla completa, para moverla como una pieza.
  - **2º clic en un cuadro:** solo ese cuadro, para cambiarle el color, el borde o la letra.
  - **Mayús + clic:** suma más cuadros.
  - **Otro clic, doble clic, Enter o F2:** escribir.
- Con cuadros seleccionados, Supr, Retroceso o «Borrar» vacían su texto sin quitarlos de la tabla. «Copiar» solo copia columnas o filas completas.
- Los cuadros sueltos no se pueden arrastrar ni girar, para no desarmar la tabla. Arrastrar un cuadro ya no abre la escritura.

## v36: guías, cuidado de la nube, modo claro y primeros pasos
- `guia.html` (+ `guia-maestros.pdf`, `guia-alumnos.pdf`, `img/guia/`): guías del modo escuela para imprimir o compartir.
- `fuente/nube.js`: antes de subir, las fotos pesadas se re-comprimen (WebP/JPEG, máx. 1800 px) sin cambiar cómo se ven; límite de 12 MB por diseño; los errores de la nube (límite diario, sin conexión, permisos) se explican con palabras sencillas.
- `fuente/equipo.js`: la presencia se actualiza cada 40 s y solo con la pestaña visible (menos escrituras).
- `74-modo-claro-atajos-y-primeros-pasos.js`: botón ☀/☾ (se recuerda), atajos nuevos (T, R, O, L, I, Ctrl+E, Ctrl+↑/↓, Ctrl+B/I/U, Ctrl+Shift+L) visibles en botones, menú «Más» y ayuda; práctica guiada «Primeros pasos» que avanza cuando el usuario hace cada cosa.

## v38: interfaz limpia
- `76-interfaz-limpia.js`: menú «Archivo» (nuevo, abrir, buscar, ayuda, modo claro, apoyar…), panel izquierdo que se oculta (flecha o clic en la pestaña activa), panel derecho flotante que solo aparece con algo seleccionado (o con «Capas»), barra flotante junto a lo seleccionado, pie con notas · páginas (ocultables) · zoom, y modo enfoque (Ctrl + \). Se puede volver a la interfaz clásica desde Archivo.
- `75-menu-de-clic-derecho.js`: menú contextual (clic derecho, dedo presionado o Shift + F10).
- `69`: los elementos con `data-fuera` viven fuera de la barra (menú Archivo o pie) y la barra adaptable los respeta.

## v40: barra rápida, medidas y conectores a mano
- `77-barra-rapida-medidas-y-conectores-a-mano.js`: barra arriba del lienzo según lo seleccionado (texto, forma, imagen, línea, varios). Cada botón abre una ventanita que usa los controles reales del panel (se prestan y se regresan). «Posición» trae orden, alinear y medidas exactas; la brocha copia el estilo al siguiente elemento que tocas.
- Aviso «ancho / alto» (y grados al girar) mientras cambias el tamaño.
- Conectores: los extremos se pueden soltar en el vacío (`libreA`/`libreB`) o en el lado exacto de una forma (`ladoA`/`ladoB` fijos); punto de en medio para doblar la línea (`desvio`); doble clic lo endereza.
- Con la interfaz limpia, el panel derecho completo solo se abre con ⚙ o «Capas».

## v41: de imagen a diagrama editable
- `78-imagen-a-diagrama.js`: sube o pega una imagen de un diagrama; Gemini (clave del usuario, en su navegador) devuelve JSON con cajas, textos, colores, líneas y conexiones (coordenadas 0-1000) y se arma con `nodo()`, `fabric.Textbox`, conectores libres y `unir()`. Opción de dejar la imagen original atrás como guía. Accesos: pestañas Diagramas e Imágenes, clic derecho y barra rápida sobre una imagen.

## v42: opciones a la izquierda, más colores y más fuentes
- Las opciones de la barra rápida (color, borde, efectos, animar, posición, fuentes, ⚙ todas las opciones y Capas) se abren en el panel izquierdo (`#tOpciones`), como Canva; los controles reales del panel se prestan y se regresan.
- `79-mas-colores-y-fuentes.js`: paleta de colores sólidos (de tu diseño, frecuentes, 150 tonos y código #hex) en Relleno y Borde; más de 170 fuentes de Google por categorías, con buscador y vista de cada nombre en su letra; se descargan solo al usarlas (y al abrir diseños que las usan).
- Arreglo: tocar dos veces «Posición», «Lista» o «Alinear» ya no da error.

## v46: pegar tablas y texto de Word, Excel y Google Docs
- `80-pegar-tablas-de-word-y-excel.js`: Ctrl+V con una tabla copiada (HTML del portapapeles) arma una tabla editable con filas, columnas, anchos proporcionales, color de cada celda, color de letra, negritas, alineación, saltos de línea y viñetas; celdas combinadas se respetan (texto en la primera). Texto con tabuladores (Excel/Sheets) también; texto normal crea un cuadro de texto. Si la página está vacía y la tabla es larga, la página se alarga.
- Copiar dentro del Diseñador deja una marca en el portapapeles: Ctrl+V pega lo interno solo si fue lo último copiado (antes bloqueaba pegar de otras apps).
- Celdas con `alinV:'arriba'` ponen el texto arriba (como Word).

## v48: Estudio de video
- `81-estudio-de-video.js`: botón 🎬 Video (barra y riel izquierdo) abre un editor de video a pantalla completa.
- Grabar: pantalla, cámara, pantalla + cámara (burbuja movible, círculo o cuadro) y «Mi presentación + cámara»; micrófono y audio del sistema se mezclan; cuenta regresiva, pausa y detener. MediaRecorder graba MP4 (H.264) si el navegador puede, si no WebM.
- Editar: subir videos, fotos y música; páginas de tu diseño como clips; línea de tiempo con recortar, dividir (S), reordenar, velocidad, volumen, silenciar, fundido, acercamiento lento; textos encima con fondo; música con volumen; deshacer/rehacer.
- Exportar: se reproduce en tiempo real a un lienzo (`captureStream`) con el audio mezclado (Web Audio) y se descarga «Mi video.mp4». Formatos 16:9, 9:16, 1:1 y 4:3.
- Todo se guarda en el navegador (IndexedDB `disenador_video`), no en la nube.

## v49: transiciones y plantillas de video
- Transiciones entre clips (`c.trans = {tipo, dur}` en el clip que entra, centradas en el corte, sin cambiar la duración): disolver, pasar por negro, destello blanco, deslizar (← → ↑), empujar, barrido, círculo, zoom, desenfoque y girar. Pestaña 🔀 Transiciones con muestras animadas, rombo ◆ entre clips en la línea de tiempo, «usar en todos los cortes» y opción en Editar. El clip que no suena se dibuja con una foto de su primer/último cuadro (`EV.snaps`), así funciona aunque los dos pedazos sean del mismo video.
- Textos con animación de entrada (aparecer, subir, rebotar, deslizar, máquina de escribir), 14 letras, color de fondo, contorno estilo TikTok y mayúsculas; se arrastran sobre la vista previa y se achican solos si una palabra no cabe. Nuevos estilos en la pestaña Texto.
- `82-plantillas-de-video.js`: 12 plantillas (3 tips, antes y después, un día en mi vida, tutorial, anuncio de evento, frase del día, carrusel de fotos, promoción, cumpleaños, intro de YouTube, exposición de clase, noticiero escolar) por categoría: Reels y TikTok (9:16), Instagram (1:1 y 4:5), YouTube y escuela (16:9). Cada escena es un espacio: tocar la vista previa, soltar un archivo encima o elegir uno de «Mis archivos» la cambia por tu foto o video sin perder textos ni transiciones.
- Las páginas de tu diseño se agregan con la transición que elijas.

## v51: sonido de la computadora al grabar
- Antes de elegir la pantalla, una guía explica dónde activar «Compartir audio del sistema» (pantalla completa) o el audio de la pestaña; se puede ocultar.
- Si se pidió el sonido de la computadora y Chrome no lo compartió (por ejemplo, al elegir una ventana), avisa antes de grabar y ofrece volver a elegir o seguir sin ese sonido.
- El audio de la pantalla se pide sin cancelación de eco ni supresión de ruido (suena tal cual) y con `systemAudio`/`windowAudio`.
- Mientras se graba, la barra muestra dos medidores en vivo: 🎤 tu voz y 🔊 el sonido de la computadora.

## v52: el teléfono como cámara
- `camara.html` (página para el teléfono) + `83-camara-del-telefono.js`: en Grabar, «📱 Usar la cámara de mi teléfono» muestra un QR; el teléfono abre la página y se conecta directo con la compu (WebRTC). Firestore (`camaras/{código}`) solo guarda los datos de conexión y se borra al conectar; el video nunca pasa por un servidor.
- La compu ve una vista previa en vivo; el teléfono graba con MediaRecorder a su máxima calidad (720p, 1080p o 4K; MP4 en iPhone) y al detener manda el archivo completo por el canal de datos, con barra de avance. Si se corta la conexión, el teléfono puede guardar el video ahí mismo.
- Funciona con «Cámara», «Pantalla + cámara» y «Mi presentación + cámara» (burbuja con el video del teléfono, su micrófono opcional y el desfase de arranque compensado). Si la compu no tiene cámara, el estudio ofrece usar el teléfono.
- **Hay que publicar las reglas nuevas de `firestore.rules`** (sección `camaras`).

## v53: plantillas «Neón y tecnología»
- `84-plantillas-neon-tecnologicas.js`: nueva categoría (chip «✨ Neón y tech») con 8 plantillas para redes: Funciones ocultas, Prototipado de apps y web, Mapas mentales ultra rápidos, Todo en un solo lugar, Mi kit de marca (1080×1080), Tip del día (1080×1350), ¡Ya disponible! (1080×1080) y Nueva función (historia 1080×1920).
- Todo es editable: textos con degradado, brillo, contorno neón e inclinación; ventanas y teléfonos en líneas, cursores, burbujas de «me gusta», nodos con íconos de línea, barras, arcos, cuadrículas, puntos, QR decorativo (se cambia por uno real en Elementos → QR) y paleta de marca.
- Las miniaturas se rehacen cuando cargan las letras (Bebas Neue, Montserrat, Pacifico…).

## v54: esquemas y líneas del tiempo
- `85-esquemas-y-lineas-de-tiempo.js`: categoría «Esquemas y líneas de tiempo» (chip «🕒») con 19 plantillas editables.
- Líneas del tiempo: con tarjetas y años, vertical (tamaño carta), en camino (de inicio a meta), por épocas, cronología en flechas, biografía y hoja de ruta por trimestres.
- Esquemas: llaves de 3 niveles, árbol de izquierda a derecha (con conectores que siguen a las cajas), índice numerado (carta), rueda de 6 partes, pirámide de 5 niveles, embudo de 4 etapas, ciclo de 6 pasos, causas y consecuencias, comparación A vs B, escalera hacia la meta, Venn de 3 y matriz de prioridades 2×2.

## v55: arreglos en celular
- El botón 🎬 Video del riel/barra de abajo abría un panel vacío y daba el error «Cannot read properties of null (reading 'classList')»: las pestañas solo toman botones con `data-tab`.
- Barra de arriba en celulares angostos (o con letra grande): «Video» también pasa al menú «⋯» y, si aún no cabe, el nombre del diseño se achica; «Exportar» siempre se ve.

## v56: herramientas para el salón, zoom en video, animaciones y más plantillas
- **Corregir sobre la entrega** (`escuela.js`): el maestro toca «✏ Corregir», la entrega se abre con una barra de marcador rojo, círculo, nota, palomita y tache (y cualquier herramienta normal); todo lo que agrega queda marcado como corrección (`esCorreccion`). «💾 Guardar corrección» la guarda en `entregas/{alumno}/correccion/ultima`; el alumno la abre con «👁 Ver las correcciones», puede quitar las marcas y volver a entregar.
- **Devolver**: el maestro devuelve una entrega con un mensaje; regresa a los pendientes del alumno («↩ Corrígela») hasta que la vuelve a entregar («✓ La corrigió»).
- **Avisos al grupo**: el maestro publica avisos; el alumno los ve al entrar al grupo y como insignia «📢 nuevo» en sus grupos.
- **Exámenes de opción múltiple**: preguntas con 2 a 6 opciones, fecha límite y opción de mostrar el resultado al terminar. Las respuestas correctas viven aparte (`claves/{examen}`); el alumno contesta una sola vez y la calificación (sobre 10) la calcula y guarda el maestro. Estadística por pregunta y columna en el Excel de calificaciones.
- **Reglas de Firestore nuevas**: `correccion`, `avisos`, `examenes/respuestas` y `claves` (hay que volver a publicar `firestore.rules`). Si aún no se publican, la escuela sigue funcionando sin avisos ni exámenes.
- **Video**: acercamientos dentro de un clip (`c.zooms`): «🔍 Acercar aquí», elegir el punto tocando el video, cuánto y cuánto dura; entra y sale suave; se reparten al dividir el clip.
- **Animaciones nuevas**: caer y rebotar, voltear, entrar en diagonal y encoger (presentación, video y página web).
- `86-plantillas-ciencias-mate-y-carteles.js`: «🔬 Ciencias y mate» (método científico, reporte de laboratorio, la célula, ciclo del agua, datos y gráfica, ficha de elemento, formulario, problema paso a paso, plano cartesiano, fracciones) y «📣 Carteles escolares» (feria de ciencias, kermés, convocatoria, concurso de ofrendas, aviso a padres, torneo, graduación, semana de la lectura).

## v57: aviso de privacidad, términos de uso y guías al día
- `privacidad.html` (aviso integral conforme a la LFPDPPP publicada en el DOF el 20 de marzo de 2025: responsable, datos por función, finalidades, menores de edad, encargados, conservación, cómo limitar el uso, derechos ARCO con plazos de 20 y 15 días, almacenamiento en el navegador, seguridad, cambios y autoridad) y `terminos.html`.
- Los datos del responsable viven en `config.js` → `legal` (responsable, marca, correo, domicilio, fecha) y se llenan solos con `legal.js`. Correo de contacto: apik.desing@gmail.com.
- Aviso simplificado junto a cada «Entrar con Google» (nube, escuela y equipo), nota al unirse a un grupo y al crear uno, y enlaces en Ayuda, inicio y guías.
- Guías actualizadas (`guia.html` y PDF): corregir, devolver, avisos, exámenes y la nueva guía «🎬 Videos para clase» (`guia-videos.pdf`), con capturas nuevas.
- Arreglos: la barra de corrección ya no se parte en dos líneas; en la calificación del alumno el comentario ya no se pega a la rúbrica.

## v58: abre más rápido, calendario, pase de lista y preguntas en la actividad
- **Carga más rápida**: el estudio de video vive aparte (`js/video.js`) y se baja solo cuando alguien lo abre (o al acercar el mouse al botón); la librería de PDF (jsPDF) se baja la primera vez que se exporta o imprime en PDF; las letras de Google ya no detienen la página; al abrir solo se esperan las fuentes del último diseño; y las miniaturas de plantillas se dibujan cuando su tarjeta se ve en pantalla (antes se dibujaban todas al abrir y trababan el celular). En un celular lento la app queda lista ~1 s antes y deja de trabarse los primeros segundos.
- **📅 Calendario del grupo** (maestro y alumno): entregas, exámenes y fechas que agrega el maestro (`grupos/{g}/eventos`), por mes, con «📥 Pasar a mi calendario» (archivo `.ics` para Google Calendar, Outlook o el celular).
- **✅ Pase de lista**: P / R / F / J por alumno y por día (`asistencia/{AAAA-MM-DD}`, solo el maestro) y el resumen de cada alumno (`asistenciaAlumno/{alumno}`, lo ve él). Resumen con % de asistencia y columnas nuevas en el Excel de calificaciones.
- **💬 Preguntas en la actividad**: el alumno pregunta desde la actividad o con «💬 Preguntar» mientras la hace; el maestro ve «💬 N» en la actividad y en sus grupos y contesta. Solo los ven el alumno y su maestro (`actividades/{a}/dudas/{alumno}/mensajes`).
- **Reglas de Firestore nuevas**: `eventos`, `asistencia`, `asistenciaAlumno` y `dudas` → hay que volver a publicar `firestore.rules`. Sin ellas, la escuela sigue funcionando y estas tres funciones avisan que faltan las reglas.
- Aviso de privacidad y guías actualizados.

## v59: notificaciones, ponderación, exámenes más completos, respaldo, maestro auxiliar y menos lecturas
- **🔔 Notificaciones**: cada usuario tiene un buzón (`buzon/{uid}/n`). Al publicar, entregar, calificar, corregir, devolver, preguntar o responder se le deja un aviso a quien corresponde; la campana muestra cuántos hay y lleva directo a lo que pasó. Con permiso del navegador, el aviso también aparece en el sistema (otra pestaña o app instalada, vía el service worker). *Para avisos con la app cerrada hace falta un servidor (Cloud Functions + Firebase Cloud Messaging, plan Blaze).*
- **⚖ Ponderación** por grupo (actividades / exámenes / asistencia, lo vencido sin entregar cuenta 0 opcional). Calificación final en el Excel y «Tu calificación hasta ahora» para el alumno.
- **Exámenes**: preguntas abiertas (el maestro pone puntos), puntos por pregunta, imagen por pregunta, tiempo límite (`examenes/{x}/inicios/{alumno}`, se envía solo al acabarse; el borrador se guarda en el navegador) y orden al azar por alumno.
- **📦 Respaldo del grupo** (.zip con JSZip, se baja al usarse): calificaciones, asistencia, plantillas y trabajos (.apik.json), correcciones, preguntas, exámenes, avisos y calendario. Después, «🧹 Borrar los trabajos de la nube» deja solo calificaciones y comentarios (`ligero:true`).
- **👥 Maestro auxiliar**: se une con el código marcando «Soy maestro(a) auxiliar» (`auxSolicitudes/{uid}`); el titular lo aprueba (`grupos/{g}.auxiliares`). En las reglas, `esMaestro()` incluye a los auxiliares.
- **Menos lecturas de Firestore** (plan gratis: 50,000 lecturas/día, 20,000 escrituras/día, 1 GiB): lo leído hace poco se reutiliza unos minutos; las actividades y exámenes que ya cerraron guardan su conteo de entregas; los pendientes del alumno se guardan 10 min. En un grupo de 30 alumnos con 10 actividades: abrir el grupo de nuevo pasó de ~450 a ~16 lecturas, y abrir la app como alumno de ~28 a ~2. El grupo muestra cuánto espacio ocupan sus trabajos.
- **Reglas nuevas**: `buzon`, `auxSolicitudes`, `inicios`, `esMaestro()` con auxiliares, borrar partes de entregas (maestro) y `abiertas` protegido → volver a publicar `firestore.rules`.

## v84: «Reducir PDF» también aligera las fuentes
- `93-reducir-peso-de-pdf.js`: antes de comprimir imágenes, revisa las fuentes incrustadas (TrueType/OpenType) y quita las tablas que los lectores de PDF no usan: colores de emojis (COLR/CPAL), mapas de bits (EBDT/EBLC, CBDT, sbix, SVG), tipografía avanzada (GSUB/GPOS/GDEF) y `meta`.
  - Caso real: una tarea exportada de Word con un emoji pesaba 4.4 MB, porque «Segoe UI Emoji» traía 7.5 MB de tabla de colores. Ahora baja a 405 KB (91 % menos).
  - Las 10 páginas quedaron idénticas al original, comparadas pixel por pixel.
- El mensaje cuando no se puede reducir ahora dice la verdad («no encontré imágenes ni fuentes que se puedan aligerar sin que se note»). Cuando se aligeran fuentes, lo avisa.

## v83: tablas estables
- `99-tablas-estables.js`:
  - Si estiras o achicas una tabla (o varias celdas juntas), ese tamaño se respeta. Antes, al escribir, la tabla se volvía a armar con su tamaño original y se encogía o se movía.
  - El estirado se guarda en las celdas (ancho, alto y tamaño de letra, sin deformar) antes de reacomodar.
  - «Copiar» una columna completa o una fila completa la agrega **dentro de la misma tabla**, justo al lado y con su texto. Antes quedaba como una tablita suelta que no se alineaba. Copiar una sola celda sigue igual.
  - Si al agregar columnas o filas (copiando, o con «＋ Columna» / «＋ Fila») la tabla ya no cabe en la hoja, se achica pareja para caber.

## v82: girar más fácil y más cuadros comparativos
- `99-girar-mas-facil.js`: la manija de girar ahora es un botón redondo con flecha, más separado de la esquina, con área de agarre de 30 px (46 px con el dedo).
  - Si queda tapada por una barra, como cuando lo seleccionado está pegado arriba, se pasa a la esquina de abajo.
  - El cursor de girar es del Diseñador, así que se ve y funciona igual con cualquier tema de cursores de Windows.
  - Nuevo botón «Girar» (15° por toque; con Mayús, al revés) en la barra de lo seleccionado y en la fila de botones del celular. No aparece donde no se puede girar, como una tabla completa.
- `99-cuadros-comparativos.js`: 8 cuadros comparativos nuevos en «Tablas y cuadros»:
  - Semejanzas y diferencias, Ventajas y desventajas y 4 temas.
  - Para imprimir en tamaño carta, con nombre, grupo y fecha.
  - Antes y después y Autores o teorías.
  - Planes o productos (1080×1350 para redes) y uno para niños.
  - Todos son tablas editables (filas, columnas, colores). Se encuentran buscando «ventajas», «antes y después», «autores», «planes»…

## v81: elegir mi IA (Ollama, LM Studio, OpenRouter, Groq, ChatGPT, Claude…)
- `99-zzzz-elegir-mi-ia.js`: ventana «Elegir mi IA» (Archivo, buscador, asistente de escritura y Diseño con IA). El asistente y el Diseño con IA usan la que elijas.
- **Gratis en tu computadora:** Ollama (`http://localhost:11434`) y LM Studio (`http://localhost:1234`), con modelos abiertos como Nemotron 3.5 Bolt E4B de Nvidia (~4 GB), Llama, Gemma o Qwen. El texto no sale de la computadora.
  - Ollama necesita permitir este sitio: iniciarlo con `OLLAMA_ORIGINS=https://gamerpc.github.io`.
  - LM Studio necesita «Enable CORS» en el servidor.
  - Chrome puede preguntar por acceso a la red local; hay que tocar «Permitir».
- **Gratis en la nube:** Google Gemini, OpenRouter (solo lista los modelos `:free`) y Groq.
- **De pago:** ChatGPT (API de OpenAI) y Claude (API de Anthropic; por defecto `claude-haiku-5-5`). Las suscripciones Plus o Pro no incluyen la API.
- **Otra compatible:** cualquier servicio con la API de OpenAI (escribes su dirección).
- «Buscar modelos» lista los modelos instalados o disponibles. «Probar» manda una pregunta corta: si falla, no cambia nada.
- Las claves se guardan solo en este navegador (`localStorage`), nunca en el repositorio ni en la página.
- «Automático» es lo de antes: IA de Chrome y, si no hay, la clave de Gemini. Convertir una imagen en diagrama sigue usando Chrome o Gemini, porque necesita ver imágenes.

## v80: diseño completo con IA
- `99-zzz-diseno-con-ia.js`: describes lo que necesitas («cartel de la feria de ciencias de 2.º A, viernes 5 a las 10 en el patio») y la IA escribe el contenido: encabezado, título, subtítulo, texto, puntos, datos (fecha, hora, lugar), llamada a la acción y pie.
- Se arma en 4 estilos a la vez (el sugerido por la IA primero) con vistas previas; tocas uno y queda en el lienzo, todo editable.
- Formatos: que la IA decida, cartel 1240×1754, publicación 1080×1350, historia 1080×1920, invitación 1500×2100 y horizontal 1920×1080.
- Se le pide a la IA no inventar fechas, lugares, precios ni teléfonos. Usa la IA de Chrome o la clave de Gemini (que se puede pegar en la misma ventana).
- Sin IA también funciona: la primera frase va de título, el resto de texto, y el formato se adivina por palabras como «cartel» o «invitación».
- Entradas: botón «¿No encuentras lo que buscas?» bajo el buscador de la página de inicio (lleva lo que escribiste), atajo «Diseño con IA», Archivo y el buscador de herramientas.
- `armarDiseno()` (en `99-zz-…`) es ahora el armador común para el calendario y la IA; tiene modo «solo vista» para dibujar miniaturas sin tocar el diseño abierto.

## v79: «Diseñar» desde el calendario arma la publicación
- `99-zz-disenar-desde-el-calendario.js`: al tocar «Diseñar» en una publicación del calendario se elige un estilo (Mi marca, Neón, Elegante o Colorido) y se arma un diseño editable con el tema como título, el texto, la llamada a la acción y los hashtags.
- La medida sale de la red y el formato: historia, reel o TikTok 1080×1920; Instagram 1080×1350; X 1600×900; YouTube 1280×720; Pinterest 1000×1500; LinkedIn 1200×1200; Facebook y otras 1080×1080.
- Las letras se achican solas hasta caber (ni muy altas ni con palabras más anchas que la caja). «Mi marca» usa los colores, letras y logo del Kit de marca.
- «Prefiero elegir una plantilla» conserva lo de antes: copia el texto y abre las plantillas de redes.
- El botón Sencillo/Completo vuelve a estar a la vista en la barra de arriba en la computadora. En el celular se sigue cambiando desde Vista.

## v78: ajustes al calendario de contenido
- En «Ideas y revisión» ya no aparecen los controles del mes (esa vista reúne todas las fechas): el CSS del calendario ignoraba el atributo `hidden`.
- Los botones de cada tarjeta (Enviar a revisión, Aprobar, Diseñar, Eliminar…) pasan a otra línea cuando no caben, en lugar de cortarse o salirse de la tarjeta.
- El calendario usa el ícono dibujado de calendario en Archivo y en la página de inicio, como el resto de la app.

## v76: bandeja de ideas y aprobaciones para community managers
- La vista **Ideas y revisión** reúne publicaciones de todas las fechas y permite filtrarlas por red y estado.
- Flujo de trabajo: idea o borrador → revisión → aprobada o cambios solicitados → programada. La opción **Diseñar** lleva al editor sin saltarse la revisión.
- **Archivo** queda visible también en modo sencillo para que no se pierda el acceso al calendario.
- La revisión es local en este navegador; para que varias personas aprueben juntas hará falta sincronizar el espacio de trabajo.

## v75: calendario de contenido para community managers
- Desde **Archivo → Calendario de contenido** o **Ctrl+K**, organiza ideas y publicaciones por fecha, cliente/campaña, red social y formato.
- La vista **Ideas y revisión** reúne todo el trabajo pendiente, con filtros por red y estado. El flujo permite enviar una idea a revisión, aprobarla, pedir cambios y marcarla como programada.
- Guarda el trabajo en el navegador, edítalo, copia el texto con llamada a la acción y hashtags, y descarga el mes en CSV.
- El planificador ayuda a preparar el contenido junto al editor; no conecta ni publica directamente en cuentas sociales.

## v74: botones grandes en el celular, preguntas frecuentes y reportar un problema
- `99-botones-grandes-al-seleccionar-en-el-celular.js`: al tocar algo en el celular sale abajo una fila de botones grandes con dibujo y nombre, según lo que tocaste. Texto: Escribir, Color, Letra, Más grande, Más chico y Efectos. Foto: Editar foto, Recortar, Quitar fondo, Voltear y tamaño. Figura: Color, Borde y tamaño. En todos: Orden, Copiar, Fijar, Borrar y Todo. «Borrar» y «Todo» quedan fijos a la derecha; lo demás se desliza. Se esconde mientras escribes. La ayuda del modo sencillo ahora señala estos botones.
- `99-ayuda-preguntas-y-reportar-un-problema.js`:
  - 12 preguntas frecuentes con buscador y botón «Muéstrame» que lo hace.
  - «Reportar un problema»: qué pasó, tipo, imagen del diseño y datos del equipo (versión, navegador, pantalla, últimos errores). Se manda por correo a la dirección de `config.js` o se comparte desde el celular con la imagen adjunta; no se sube nada a ningún servidor.
  - Se abre desde la página de inicio («Ayuda»), Archivo, el buscador, F1 y la ventana de Ayuda de siempre.
- Corrección de v73: en el celular no se veían los íconos de «Abrir» y «Mi escuela» del inicio ni los botones del editor de fotos.

## v73: íconos dibujados en lugar de emojis
- `98-iconos-dibujados-en-inicio-y-ventanas.js`: la página de inicio (modos, accesos, ventajas, atajos, categorías), la descarga en un paso, el editor de fotos, «Reducir PDF», el historial y la ayuda del modo sencillo usan dibujos del mismo estilo que la barra en lugar de emojis, que cambian en cada celular y en equipos viejos salen como cuadritos.
- Se agregaron 47 dibujos a `ICONOS_UI` y una tabla `EMOJI_ICONO`; los textos de esas ventanas se revisan solos cuando cambian. Lo que está dentro de los diseños (plantillas) no se toca.

## v72: revisión de accesibilidad y uso con el dedo
- Revisión con las reglas de UI/UX (accesibilidad, tamaño de botones, letras, movimiento) y axe-core en inicio y editor, en computadora (claro y oscuro) y celular: de 3–4 fallas por pantalla a 0.
- Pestañas del panel con `role="tab"`, `aria-selected` y `aria-controls` correctos (se actualizan solas); miniaturas de páginas con texto alternativo.
- Modo claro: el azul de acento pasa a `#056fa3` para que se lea bien sobre blanco (contraste 4.5:1); el contorno de foco también.
- Letras mínimas de 12 px en pestañas, tarjetas de plantillas y etiquetas del modo sencillo.
- En celular, todos los botones de la barra, páginas, paneles, inicio, editor de fotos y descarga miden al menos 44×44 px.
- Respeta «reducir movimiento» del sistema (sin animaciones ni transiciones largas).

## v71: reglas, historial de cambios, carpetas de capas, WEBP y ZIP
- `97-reglas-historial-carpetas-y-webp.js`:
  - **Reglas** arriba y a la izquierda del lienzo (px, o cm si el diseño tiene medida real; la esquina cambia la unidad). Marcan la hoja, lo seleccionado y dónde está el ratón. Encendidas en el modo completo y apagadas en el sencillo; se cambian en Archivo → «📏 Mostrar/Ocultar reglas». No salen en celular.
  - **Historial de cambios** (Archivo, Ctrl+K): lista de pasos con lo que pasó en cada uno («Mover texto «Sofía»», «Borrar globo»…) y cuándo; toca uno para regresar. Ahora guarda hasta 200 pasos, con un tope de memoria para diseños con muchas fotos (`04-…`).
  - **Carpetas de capas** (propiedad `carpeta`): «📁 Nueva carpeta con lo seleccionado» en Capas; la carpeta se abre y cierra, se renombra con doble clic, oculta o bloquea todo junto, se deshace con ✕, y al soltar una capa encima se mete en ella. Se guarda en el archivo.
  - **WEBP** al descargar (ligero, con transparencia; en Safari baja PNG y avisa) y **«Juntar en un ZIP»** cuando se descargan varias páginas como imagen.

## v70: más rápido en equipos sencillos y ventajas a la vista
- Las miniaturas de plantillas se guardan en el equipo (IndexedDB `disenador-vistas`, con una huella del código de cada plantilla para que se rehagan si cambia); solo se guardan si las letras ya cargaron.
- El lienzo se dibuja con máximo 2 puntos por pixel (`fabric.devicePixelRatio`) y no se rehace si no cambió de tamaño; el color de la mesa se guarda en lugar de leerse en cada cuadro.
- Los íconos dibujados (`68-…`) ya no recorren toda la página con cada cambio: solo revisan lo que se agregó o cambió.
- Medido con el procesador 6 veces más lento y pantalla de celular: la página de inicio aparece en 3.0 s (antes 4.7 s) y en la segunda visita en 2.3 s, con la mitad de tareas largas.
- Ventajas a la vista: franja en la página de inicio (gratis de verdad, tus diseños se quedan en tu equipo, funciona sin internet, sin anuncios) y sección «¿Por qué el Diseñador?» en `inicio.html#diferente`.

## v69: descargar en un paso y plantillas de invitaciones y diplomas
- `95-descarga-facil.js`: «Exportar» (botón, Ctrl+E, buscador) pregunta primero «¿Para qué lo quieres?»: Para compartir (JPG; en celular abre el menú de compartir, por ejemplo WhatsApp), Para imprimir (PDF de buena calidad), Para entregar una tarea (PDF ligero), Imagen en alta calidad (PNG), Para presentar (PowerPoint, si hay varias páginas), Video y Para la imprenta (si el diseño tiene medida real). «⚙ Más opciones» abre la ventana completa (`abrirModal.directo('mExportar')`).
- `96-invitaciones-y-diplomas.js`: nueva categoría «🎉 Invitaciones, diplomas y tarjetas» con 8 plantillas: diploma clásico, reconocimiento escolar, constancia de participación, invitación de cumpleaños infantil, de XV años, de boda, a junta de padres y tarjeta del Día del Maestro. «Invitación» y «Diploma» se agregaron a las ideas de la página de inicio.

## v68: mesa de trabajo alrededor de la hoja
- El lienzo de fabric ahora ocupa también la zona gris alrededor de la hoja (`acomodarLienzo` en `02-lienzo.js`, con `OX`/`OY` = dónde empieza la hoja). Se puede tomar, mover, girar y agrandar lo que está en la orilla o se sale, usar sus manijas aunque queden fuera, dibujar y hacer la selección con recuadro empezando afuera. Lo que queda fuera de la hoja se ve deslavado y no sale al descargar (las descargas siguen saliendo de la hoja).
- Al acercar, queda un margen de 120 px alrededor para llegar a las orillas. Se reacomoda sola al abrir o cerrar paneles. Se ajustaron las guías, la pluma, el recorte libre, las conexiones de mapas y el lienzo flexible para usar `OX`/`OY`.

## v67: editor de fotos (estilo Photoshop / Canva)
- `94-editor-de-fotos.js`: al tocar una foto, «🎨 Editar foto» (en la barra rápida, en el panel de la imagen y en Ctrl+K) abre un editor a pantalla completa con:
  - **Ajustar:** ✨ Mejorar automáticamente, exposición, contraste, saturación, temperatura, luces, sombras, nitidez, viñeta y grano.
  - **Filtros** de un toque con vista previa: Vívido, Cálido, Frío, Luminoso, Dramático, Vintage, Blanco y negro, B/N intenso, Sepia, Duotono (colores a elegir) y Película.
  - **Pinceles:** Borrar, Restaurar, Corrector (quita manchas u objetos pequeños rellenando con lo de alrededor), Desenfocar y Pixelar (para ocultar caras o datos), con tamaño y bordes suaves.
  - **Fondo con IA** (usa el mismo modelo de «Quitar fondo con IA»): desenfocar el fondo, ponerle un color o quitarlo.
  - Deshacer/Rehacer propios, 👁 Comparar con la original (mantener presionado), Aplicar o Cancelar. Se trabaja sobre una copia de hasta 1100 px y al aplicar se repite todo sobre la foto real (hasta 4000 px); se guarda en PNG si quedó transparencia, si no en JPG.

## v66: reducir el peso de un PDF
- `93-reducir-peso-de-pdf.js` (pdf-lib 1.17.1, se carga solo al usarla): elige uno o varios PDF y bájales el peso en el navegador; el archivo no sale del equipo. Las letras y dibujos se quedan como estaban (siguen siendo texto seleccionable): solo se vuelven a comprimir las fotos (JPG y PNG, también con ASCII85) a un tamaño máximo según el nivel (Poco 2400 px · Recomendado 1700 px · Lo más posible 1200 px) y se comprimen sin pérdida las partes que venían sin comprimir. Las imágenes CMYK, indexadas o con máscaras no se tocan para no cambiar sus colores. Si no baja, se avisa y no se descarga nada.
- Está en la página de inicio («📉 Reducir un PDF»), en Archivo y en el buscador de herramientas (Ctrl+K).

## v65: página de inicio completa
- `91-pantalla-de-inicio.js` ahora es una página completa antes del diseñador (ya no una ventana encima): encabezado con Sencillo/Completo, Abrir, Mi escuela e «Ir al diseñador»; el buscador «¿Qué quieres crear hoy?» (con dictado) filtra en vivo la **galería de todas las plantillas** con su vista previa, por categorías; «Empieza en blanco» con tamaños; atajos; y «Tu último diseño» para seguir donde te quedaste.
- Si ya hay un diseño y eliges una plantilla o un tamaño nuevo, pregunta una sola vez antes de cambiarlo. La app abre siempre en esta página (salvo si se llega por un enlace).

## v64: modo sencillo para todas las edades
- `92-modo-sencillo.js`: dos modos. **Sencillo** (para quien llega nuevo: niños, adultos mayores, principiantes) esconde lo avanzado (Mi marca, Web y apps, Video, Equipo, Capas, notas, diapositivas, conectores, animación, posición exacta…), pone el nombre escrito debajo de cada botón, usa palabras fáciles (Figuras, Stickers, Fotos, Descargar) y muestra abajo una ayudita que dice qué hacer en cada momento. **Completo** es la app de siempre, para quien ya diseña. Quien ya usaba la app sigue en el completo.
- Se cambia con el botón «😊 Sencillo / 🎨 Completo» de la barra de arriba, en Archivo o en la pantalla de inicio. La ayudita se puede ocultar (✕) y volver a mostrar desde Archivo.

## v63: pantalla de inicio «¿Qué quieres crear hoy?»
- `91-pantalla-de-inicio.js`: al abrir la app sin diseño (y al tocar Nuevo, el logo o Archivo → 🏠 Inicio) aparece una pantalla amigable: buscar plantillas escribiendo o **dictando con la voz** (si el navegador lo permite), ideas rápidas, tamaños con su silueta real (publicación, historia, presentación, hoja carta, lona 2 × 1 m, taza 11 oz) y atajos a lo más usado (abrir, escuela, mapa mental, quitar fondo, QR, video). Se cierra con Esc o «Ir al lienzo»; no aparece si se llega por un enlace.
- Idea tomada de la propuesta de Gemini (v63 «Bento Hub»), reescrita para que cada botón haga algo real dentro del Diseñador.

## v61: cartel de logros con fotos
- Plantilla «Logros de la escuela con fotos» en 📣 Carteles escolares (`88-cartel-de-logros-con-fotos.js`): encabezado con 3 lugares para logos, franja con escena escolar, título con píldora y seis recuadros de colores con pestaña, marcos para soltar fotos y texto. Los textos se ajustan solos para no partirse (`CABE`).

## v62: invitaciones privadas para escuela y equipos cerrados
- Los grupos ya no se pueden listar ni leer sin pertenecer. Para unirse, la app consulta un código aleatorio de 12 caracteres, no una búsqueda pública de todos los grupos. Las reglas verifican ese código al crear la membresía o pedir acceso como auxiliar.
- Los grupos anteriores conservan sus códigos hasta que el maestro titular elija **«Renovar código para proteger el grupo»**. Al renovarlo, el código anterior deja de servir y se debe compartir el nuevo.
- Los datos internos de un equipo solo se leen mientras está abierto o por su dueño; cerrar el equipo también protege objetos, presencia y comentarios.
- Para activar estas protecciones, actualiza la app y después publica `firestore.rules` en Firebase. La edición de reglas no se publica automáticamente desde GitHub.

## v60: lonas, sublimación y archivos para imprenta
- **Medida real** (`87-lonas-sublimacion-e-imprenta.js`): el diseño guarda `med:{pxcm}` (cuántos px del lienzo son 1 cm). En «Tamaño» hay medidas de lonas (1×1 a 6×3 m, pendones, roll-up, X-banner, backdrop, mampara, vinil) y de sublimación (tazas 11/15 oz, termos, playera, mouse pad, cojín, gorra, rompecabezas, plato, azulejo, llavero, bolsa, placa), y medida personalizada en cm, m o pulgadas. La barra muestra «3 × 1 m».
- **16 plantillas** «🖨 Lonas y sublimación» (gran apertura, promoción, cumpleaños, graduación, se vende, menú, kermés, roll-up, pendón, backdrop, taza, termo, playera, mouse pad, cojín, gorra).
- **Exportar → 🖨 Para imprenta**: PDF (con sangrado y marcas de corte), TIFF (Deflate, RGB o CMYK aproximado), PSD de Photoshop (RLE, con resolución), EPS (JPEG dentro, para Corel/Illustrator), JPG y PNG con dpi guardados; espejo para sublimación/transfer y PNG transparente para DTF/vinil. Se dibuja por tiras (≈16 MP cada una), sin caché de objetos, para que lonas de varios metros salgan nítidas; si no cabe, baja los dpi y lo avisa.
- **Abrir archivos de otros programas como imagen**: PSD (imagen combinada, RGB/CMYK/gris, 8 o 16 bits), TIFF (UTIF.js + pako, se bajan al usarse), PDF y AI compatible con PDF (pdf.js, hasta 10 páginas) y EPS con vista previa TIFF. El .cdr explica cómo exportarlo desde Corel.
- En diseños con medida real las fotos subidas se guardan hasta 4000 px (antes 2400) para que se impriman mejor.
- Guía nueva «🖨 Lonas y sublimación» (`guia.html#imprenta`, `guia-imprenta.pdf`).

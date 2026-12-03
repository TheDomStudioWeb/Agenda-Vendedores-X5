# Manual interno · Control de contratos (X5 Cuyo Hub)

Pantalla: **Hub → Ventas → Control de contratos** (`contratos.html`). Es solo **nominal**: se controla el número y el estado de cada contrato; no se suben archivos ni fotos.

## Estados
- **Disponible**: en gerencia, sin repartir.
- **Vacío**: entregado a un jefe o vendedor, sin completar.
- **Completo**: el cliente lo completó.
- **Cargado**: cargado en el sistema.
- **Recibido**: el jefe lo recibió del vendedor y lo tiene para rendir a gerencia.
- **Rendido**: rendido a gerencia; se registra el pago del sellado (el monto es libre, varía según el contrato).
- **Enviado a casa central**: gerencia ya mandó el contrato rendido a casa central. Es el último paso: el contrato queda cerrado y nadie más lo puede cambiar (solo gerencia, si se marcó por error, con «Volver a Rendido»). En los cuadros figura como «En casa central».
- **Anulado**: extraviado, dañado o dado de baja (solo gerencia).
- **En la calle** = Vacío + Completo + Cargado + Recibido (todavía no rendidos a gerencia).

## Quién hace qué
- **Gerente Comercial**: carga números, ve todo, asigna, es el único que marca **Rendido** y **Enviado a casa central**, corrige estados y anula.
- **Jefe de Ventas / Referente**: ve lo suyo y lo de su equipo (según Personal.reporta_a); reparte a su equipo, marca **Recibido** (no Rendido) y corrige.
- **Asesor**: ve sus contratos; marca Completo y Cargado.

**Cuenta de solo lectura (rol «Control»):** para quien envía los contratos a sucursal. Ve todos los contratos, equipos y estados (incluidos los que están en gerencia), pero no puede modificar nada. Tampoco puede entrar al Mini CRM: si lo intenta, la pantalla lo deriva al Control de contratos. Se crea en la hoja «Personal» con rol «Control».

**Rol «Supervisor»:** ve el Control de contratos completo igual que «Control», y además todo el CRM y las herramientas, siempre en solo lectura (ver el manual interno del Hub).

## Flujo
1. Gerencia carga los números disponibles (lista o rangos: `1001-1050`).
2. Gerencia asigna a jefes; los jefes reparten a vendedores (tildar contratos → "Asignar a…"). Se puede devolver a gerencia.
3. El vendedor marca Completo y Cargado.
4. El jefe marca Recibido cuando el vendedor le entrega el contrato.
5. Gerencia rinde: se registra forma del sellado (Transferencia con N.º de operación, o Contado con el nombre de quien dio el visto bueno) y monto opcional.
6. Gerencia marca **Enviado a casa central** cuando manda el contrato a casa central: desde el detalle del contrato (botón «Marcar enviado a casa central») o varios juntos (tildar los Rendidos → «Marcar enviado a casa central»). Solo se puede desde Rendido. El sellado registrado se conserva.

## Carga inicial de lo ya repartido (solo gerencia)
Panel "Cargar números", segundo cuadro: un contrato por renglón `número;responsable;estado;cliente` (cliente opcional). El responsable debe existir en la hoja Personal. Si el contrato ya existe se actualiza. Los renglones con error se informan y no se cargan.

## Puesta en marcha
1. Pegar `apps-script/Code.gs` en Apps Script y **Implementar → Administrar implementaciones → Nueva versión**.
2. Se crean solas las hojas `Contratos` y `ContratosLog` (historial de cada cambio).
3. Subir los archivos del Hub a GitHub Pages (el servicio se actualiza al subir la versión del sw).

Desarrollado por The DOM Studio Web · WhatsApp 261-3431216 · thedomstudioweb@gmail.com

## Conexión con el CRM (venta cerrada)
- Al marcar **Venta cerrada** en el Mini CRM, el **N.º de contrato es obligatorio**: sin número la venta no se guarda, y no se puede borrar el número de una venta.
- Al guardar el número, el contrato pasa solo de **Vacío a Completo** en el gestor y toma el nombre del cliente. Solo si es del vendedor (o de su equipo, si carga un jefe).
- Si el número no existe, es de otra persona, está sin asignar, anulado o ya más avanzado, el CRM avisa con un cartel y **no cambia nada**.
- Si se corrige el número, el anterior vuelve a Vacío (solo si estaba Completo por esa misma venta) y avisa.
- Sin señal, el cambio queda en cola y se aplica al reconectar.

## Antigüedad sin rendir (solo gerencia y control, 25/11/2026)

Debajo del texto «En la calle» aparece la tarjeta **Antigüedad sin rendir**. Cuenta los contratos ya vendidos que todavía no se rindieron (Completo, Cargado o Recibido) según los días que llevan en su estado actual: **0 a 7**, **8 a 15**, **16 a 30** y **más de 30**. Cada tramo muestra la cantidad y el sellado pendiente; de 8 a 15 se ve en amarillo y desde 16 en rojo. Al tocar un tramo, la lista de abajo muestra solo esos contratos (se vuelve a tocar para quitar el filtro). Se mide desde la fecha del último cambio de estado, así que marca dónde está trabado cada contrato. La ven Gerente Comercial, Control, Supervisor y Director Comercial General. No requiere cambios en el script.

## Lista de precios (planes) y sellado
- Hoja `Precios`. Columnas: código (PX61…), vehículo, apertura de carpeta (cuota 5 o 10; solo informativo), **adelanto mensual (valor de cuota)**, **sellado**, pago 1 y 2 (solo informativo).
- Solo gerencia la carga: Hub → Control de contratos → "Lista de precios". Se puede pegar desde Excel o Word. Dos modos: **agregar o actualizar** solo los códigos pegados, o **reemplazar todo** (si hay un renglón con error, no cambia nada).
- En el CRM, al cerrar una venta se piden **N.º de contrato y código del plan**, los dos obligatorios. Se muestra el vehículo, la cuota y el sellado a rendir.
- El contrato guarda una copia del código, la cuota y el sellado del momento de la venta: si el listado cambia después, las ventas anteriores no se modifican.
- **Corregir un sellado mal cargado:** si un valor de la lista estaba mal, corregilo en la lista y tocá **"Revisar sellado a rendir contra la lista"** (también se abre solo después de guardar la lista si hay diferencias). Muestra cada contrato en la calle (Completo, Cargado o Recibido) cuyo sellado o cuota no coincide, con el valor viejo tachado y el nuevo, y el total a rendir antes y después. Gerencia elige cuáles corregir. Los **Rendidos no se tocan** (quedan como se rindieron) y cada corrección queda en el log de contratos.
- El vendedor ve en cada contrato el **sellado a rendir** y el total. Los jefes ven el total por vendedor.
- Al rendir, el monto del sellado se toma del contrato; gerencia puede escribir otro monto si se pagó distinto.

## Vistas de la pantalla
- **Rejilla** (por defecto): cada contrato es un cuadro con su número, coloreado por estado y con el nombre del responsable. Tocar un cuadro abre el detalle. **Elegir varios** permite tocar varios (o "Elegir todos") para asignarlos o cambiarles el estado juntos.
- **Lista**: tarjetas con el detalle de cada contrato; se elige con casillas.
- **Equipo** (jefes y gerente): una tarjeta por responsable con barra de avance (vacío, completo, cargado, recibido, rendido) y el sellado a rendir. Tocarla filtra los contratos de esa persona.
- Los botones de estado de arriba también filtran.

## Cargas y correcciones
- Los números de contrato llevan **solo cifras**. Si un renglón se carga mal (por ejemplo sin los `;`), el sistema lo rechaza y dice cuál es.
- En la rejilla, cada cuadro muestra las **iniciales** del responsable (nombre y apellido); al mantener apretado o en el detalle se ve el nombre completo.
- Un contrato cargado por error y que está en gerencia (o anulado) se puede **quitar del listado** (solo gerencia): se elige en la rejilla o en la lista y se toca "Quitar del listado". Queda anotado en el historial. Los que están en la calle o rendidos no se pueden quitar, solo anular.

## Recorrido de los contratos (Hub 3.0 · etapa 3, 02/12/2026)
- Arriba se ve el **recorrido** en 5 pasos: En gerencia (solo gerencia), En la calle, Recibidos (por los jefes), Rendidos y Casa central. Tocá un paso para ver solo esos contratos; tocalo de nuevo para ver todos.
- Debajo, **En la calle** se abre en vacíos, completos y cargados (y anulados, si hay), también para tocar. A la derecha, el sellado a rendir.
- **Una sola alerta en rojo:** «N vendidos sin rendir hace más de 15 días» (completos, cargados o recibidos que llevan más de 15 días en ese estado). Tocala para ver cuáles son. Si no hay ninguno, la alerta no aparece.
- La antigüedad por tramos (0 a 7, 8 a 15, 16 a 30, más de 30 días) sigue debajo, para el detalle.
- **Para responder por voz:** «¿Qué es la alerta roja de Contratos?» → Son los contratos vendidos que hace más de 15 días que no se rinden. Tocala y te muestra cuáles son y quién los tiene.

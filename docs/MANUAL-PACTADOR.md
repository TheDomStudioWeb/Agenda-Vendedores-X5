# Manual interno · Rol «Pactador» (vendedor setter)

Hub Comercial X5 Cuyo · versión del backend 2.39

## Qué es

El Pactador es un vendedor *setter*: contacta leads y consigue entrevistas. No vende ni sigue la entrevista.
Su trabajo termina cuando **pacta la entrevista y elige al responsable: Gerencia o un Jefe de Ventas**.

## Qué ve

- **Leads**: solo los suyos (los que carga él y los que le asigna gerencia o su jefe).
- **Armador de Plan**: para calificar al cliente y guardarlo como lead calificado.
- **Entrenador de objeciones**: para practicar (su progreso queda guardado).

Todo lo demás le queda invisible: Agenda, Métricas, Resumen, Contratos, Radar de Usados, Auditoría, Padrinos,
Legajos, Validador DNI, X5 Check, Ingreso y egreso, Gestoría, Mi tarjeta y Hubbie. Si abre una de esas
direcciones, el Hub lo devuelve a sus leads. El servidor también le rechaza cualquier otro pedido.

## Cómo se da de alta

En la hoja **Personal** de la planilla, cargar a la persona con:

- `rol`: **Pactador** (escrito así, con mayúscula).
- `estado`: Activo.
- `reporta_a`: su Jefe de Ventas (así el jefe ve sus leads). Gerencia ve todo igual.

## Cómo trabaja, paso a paso

1. Entra al Hub con su usuario. El inicio muestra «Tus leads de hoy»: a contactar, vencidos y entrevistas pactadas hoy.
2. **Cargar lead**: en Leads → «Cargar un lead propio» (o desde el Armador con «Guardar como lead calificado»).
3. Llama o escribe por WhatsApp desde la tarjeta del lead y va cambiando el estado y las notas.
4. Cuando el cliente acepta, pone el estado **Entrevista pactada** (o toca **Pactar entrevista**). Se abre solo el formulario: el estado no se guarda hasta pactar.
5. Completa lugar (agencia, domicilio o virtual), fecha, hora y el **responsable de la entrevista**: Gerencia o un Jefe de Ventas, con su nombre.
6. Toca **Pactar y asignar entrevista**.

## Qué pasa después

- La entrevista queda en la **agenda del responsable elegido**, a su nombre (después la puede reasignar a un vendedor de su equipo), con el teléfono del cliente y quién la pactó (columna `pactado_por` en «Hoja 1»).
- Al responsable le llega un aviso por Telegram: «Te pactaron una entrevista».
- En «Para hoy» el lead sigue a la vista hasta que pasa la fecha de la entrevista.
- El lead del Pactador queda bloqueado con «Entrevista pactada · fecha · responsable». Ya no la puede editar: la sigue el responsable.
- Si la entrevista queda en seguimiento, descartada o cancelada, el lead se vuelve a habilitar para el Pactador.

## Preguntas frecuentes

- **¿A quién puede asignar la entrevista?** Solo a Gerencia (Gerente Comercial) o a un Jefe de Ventas activos. No a vendedores directos, a otro Pactador ni a supervisores.
- **¿Puede pactar dos entrevistas del mismo lead?** No, mientras la primera siga activa.
- **¿Puede ver o cambiar la entrevista después?** No. Solo ve la fecha, la hora y a quién se la asignó, en la tarjeta del lead.
- **¿Puede cargarle un lead a otra persona?** No: el lead siempre queda a su nombre.
- **¿Cuenta para las métricas de ventas?** No vende, así que no tiene meta. Las entrevistas que pacta quedan marcadas con `pactado_por` para medirlo más adelante.

---
Desarrollado por The DOM Studio Web

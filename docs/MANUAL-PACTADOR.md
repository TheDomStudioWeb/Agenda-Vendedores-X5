# Manual interno · Rol «Pactador» (vendedor setter)

Hub Comercial X5 Cuyo · versión del backend 2.38

## Qué es

El Pactador es un vendedor *setter*: contacta leads y consigue entrevistas. No vende ni sigue la entrevista.
Su trabajo termina cuando **pacta la entrevista y se la asigna a un vendedor o a un Jefe de Ventas**.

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
4. Cuando el cliente acepta, pone el estado **Entrevista pactada** y toca **Pactar entrevista**.
5. Completa lugar (agencia, domicilio o virtual), fecha, hora y **a quién se la asigna** (vendedor o Jefe de Ventas activo).
6. Toca **Pactar y asignar entrevista**.

## Qué pasa después

- La entrevista queda en la **agenda del vendedor elegido**, a su nombre, con el teléfono del cliente y quién la pactó (columna `pactado_por` en «Hoja 1»).
- Al vendedor le llega un aviso por Telegram: «Te pactaron una entrevista».
- El lead del Pactador queda bloqueado con «Entrevista pactada · fecha · vendedor». Ya no la puede editar: la sigue el vendedor.
- Si la entrevista queda en seguimiento, descartada o cancelada, el lead se vuelve a habilitar para el Pactador.

## Preguntas frecuentes

- **¿Puede pactarle a otro Pactador, a gerencia o a un supervisor?** No: solo a Asesor, Referente, Negociador o Jefe de Ventas activos.
- **¿Puede pactar dos entrevistas del mismo lead?** No, mientras la primera siga activa.
- **¿Puede ver o cambiar la entrevista después?** No. Solo ve la fecha, la hora y a quién se la asignó, en la tarjeta del lead.
- **¿Puede cargarle un lead a otra persona?** No: el lead siempre queda a su nombre.
- **¿Cuenta para las métricas de ventas?** No vende, así que no tiene meta. Las entrevistas que pacta quedan marcadas con `pactado_por` para medirlo más adelante.

---
Desarrollado por The DOM Studio Web

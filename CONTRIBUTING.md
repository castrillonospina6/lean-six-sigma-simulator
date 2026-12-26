# Guía de contribución

Gracias por querer mejorar Planta LSS. Este proyecto vive de dos tipos de aporte que valen lo mismo: **código** y **revisión experta** de docentes y profesionales de la ingeniería industrial.

## Formas de ayudar

- **Reportar un error de funcionamiento**: algo se rompe, no carga o calcula mal. Usa la plantilla _Error de funcionamiento_.
- **Reportar un error conceptual**: una fórmula, una explicación o una respuesta del reto no es correcta. Usa la plantilla _Error conceptual_ y, si puedes, cita la fuente (libro, norma, artículo).
- **Proponer una herramienta nueva** con la plantilla _Nueva herramienta_.
- **Mejorar textos**: ortografía, claridad, ejemplos más cercanos a la planta.
- **Traducir** la interfaz al inglés o al portugués (ver [ROADMAP.md](ROADMAP.md)).
- **Programar**: arreglar issues, mejorar la accesibilidad, escribir pruebas o crear simuladores.

¿Primera vez contribuyendo a un proyecto de código abierto? Busca los issues con la etiqueta `good first issue`: están acotados y explican qué archivo tocar.

## Preparar el entorno

```bash
git clone https://github.com/castrillonospina6/lean-six-sigma-simulator.git
cd lean-six-sigma-simulator
npm install
npm run dev
```

Antes de abrir un pull request corre:

```bash
npm run check
```

Ese comando verifica tipos, lint, formato y pruebas. Es lo mismo que corre la integración continua, así que si pasa en tu máquina pasará en GitHub. Para formatear automáticamente usa `npm run format`.

## Flujo de trabajo

1. Comenta en el issue que vas a trabajar en él, para no duplicar esfuerzos.
2. Haz un fork y crea una rama con un nombre descriptivo: `fix/cpk-limite-inferior`, `feat/modulo-amef-proceso`.
3. Haz commits pequeños con mensajes en presente: `Corrige el cálculo de Ppk con un solo límite`.
4. Abre el pull request contra `main` y completa la plantilla.
5. Un mantenedor lo revisará. Es normal que pidamos ajustes; no es un rechazo.

## Convenciones del código

- **Idioma**: la interfaz, los comentarios y los nombres de dominio están en español (`tiempoCiclo`, `Estacion`). Las palabras técnicas de programación pueden quedar en inglés.
- **TypeScript estricto**: sin `any` salvo que esté justificado.
- **Sin dependencias nuevas** sin discutirlo antes en un issue. Los gráficos, la estadística y las simulaciones son propios a propósito: así se pueden auditar.
- **Números reproducibles**: usa `makeRng(seed)` de `src/lib/random.ts`, nunca `Math.random()` dentro de un cálculo que se califica.
- **Cálculos con pruebas**: si tocas `src/lib`, `src/engines` o un archivo `*Core.ts`, añade o actualiza su prueba `*.test.ts` con valores de referencia (R, Minitab, Excel o un libro de texto) y cita de dónde salen.

## Cómo añadir una herramienta nueva

Cada herramienta es un componente React en `src/modules/<cinturón>/` registrado en `src/catalog.ts`.

1. Crea el archivo, por ejemplo `src/modules/green/AmefProceso.tsx`:

   ```tsx
   import { useState } from 'react'
   import { Panel, ScoreCard, Theory } from '../../components/ui'
   import { useScore } from '../../components/score'

   export default function AmefProceso() {
     const { submit } = useScore()
     const [score, setScore] = useState<number | null>(null)

     return (
       <>
         <Theory>
           <p>Qué es la herramienta, cuándo se usa y sus fórmulas.</p>
         </Theory>
         <Panel title="Simulador">{/* La práctica interactiva */}</Panel>
         {/* Al terminar el reto: setScore(s); submit(s) con s entre 0 y 100 */}
         {score !== null && <ScoreCard score={score} />}
       </>
     )
   }
   ```

2. Regístrala en `src/catalog.ts`, dentro de `MODULES`:

   ```ts
   m('amef-proceso', 'AMEF de proceso', 'green', ['A', 'I'], 'diagrama', 'Priorizar modos de falla del proceso', () => import('./modules/green/AmefProceso')),
   ```

   Los argumentos son: identificador para la URL, nombre visible, cinturón, fases DMAIC, motor que usa, qué enseña y la carga diferida del componente.

3. Reutiliza lo que ya existe antes de crear algo nuevo:
   - `engines/line`: líneas de producción con estaciones, buffers, fallas y kanban.
   - `engines/des`: colas y eventos discretos.
   - `engines/diagram`: diagramas con nodos y conexiones.
   - `engines/roleplay`: decisiones con escenas e indicadores.
   - `engines/charts`: gráficos XY, de barras e histogramas.
   - `components/ui`: paneles, indicadores, controles deslizantes, pestañas, quiz.

4. El reto debe poder aprobarse (70 puntos o más) con una decisión razonable y debe premiar la mejor decisión con 100. Si tiene un óptimo calculable, añade una prueba que lo verifique.

## Código de conducta

Al participar aceptas el [código de conducta](CODE_OF_CONDUCT.md). En resumen: trato respetuoso, crítica a las ideas y nunca a las personas.

## Licencia

Al contribuir aceptas que tu aporte se publique bajo la [licencia MIT](LICENSE) del proyecto.

import { useState } from 'react'
import { Feedback, ScoreCard, Seg, Theory } from '../../components/ui'
import { useScore } from '../../components/score'
import { DialogueView } from '../../engines/roleplay/Dialogue'
import { useDialogue, type DScene, type Meter } from '../../engines/roleplay/useDialogue'

const METERS: Meter[] = [
  { id: 'prof', label: 'Profundidad del análisis', start: 0, min: 0, max: 100 },
  { id: 'evid', label: 'Respaldo en evidencia', start: 50, min: 0, max: 100 },
]

const ev = (t: string) => (
  <div className="small" style={{ background: 'var(--paper)', padding: '8px 12px', borderRadius: 6 }}>
    Evidencia en sitio: {t}
  </div>
)

const CASE_A: DScene[] = [
  {
    id: 'w1',
    title: 'Problema: charco de aceite junto a la inyectora 4',
    speaker: 'Facilitador',
    text: '¿Por qué hay aceite en el piso?',
    evidence: ev('Gotas que caen desde el acople de la manguera hidráulica del cilindro de cierre.'),
    options: [
      { text: 'Porque la manguera hidráulica tiene una fuga en el acople.', next: 'w2', quality: 'good', effects: { prof: 20, evid: 10 }, feedback: 'Basado en lo observado (genchi genbutsu).' },
      {
        text: 'Porque alguien derramó aceite al rellenar el tanque.',
        next: 'w2',
        quality: 'bad',
        effects: { evid: -20 },
        feedback: 'No hay evidencia de un derrame: el goteo viene del acople. Retomemos desde lo observado.',
      },
      { text: 'Porque el personal de aseo no limpió.', next: 'w2', quality: 'bad', effects: { evid: -15 }, feedback: 'Eso explica por qué sigue ahí, no por qué apareció.' },
    ],
  },
  {
    id: 'w2',
    speaker: 'Facilitador',
    text: '¿Por qué tiene fuga la manguera?',
    evidence: ev('La manguera está agrietada en la zona del doblez, junto al acople.'),
    options: [
      { text: 'Porque la manguera está agrietada por fatiga en el doblez.', next: 'w3', quality: 'good', effects: { prof: 20, evid: 10 } },
      {
        text: 'Porque el aceite es de mala calidad.',
        next: 'w3',
        quality: 'bad',
        effects: { evid: -15 },
        feedback: 'El aceite cumple especificación según el último análisis. La grieta es mecánica.',
      },
    ],
  },
  {
    id: 'w3',
    speaker: 'Facilitador',
    text: '¿Por qué está agrietada?',
    evidence: ev('La placa indica instalación hace 3 años. El fabricante recomienda cambio cada 12 meses en servicio de alta presión.'),
    options: [
      { text: 'Porque superó su vida útil: lleva 3 años y debía cambiarse cada año.', next: 'w4', quality: 'good', effects: { prof: 20, evid: 10 } },
      {
        text: 'Porque la máquina vibra mucho.',
        next: 'w4',
        quality: 'ok',
        effects: { evid: -5 },
        feedback: 'La vibración contribuye, pero está dentro de lo normal; el dato fuerte es la edad de la manguera.',
      },
    ],
  },
  {
    id: 'w4',
    speaker: 'Facilitador',
    text: '¿Por qué no se cambió a tiempo?',
    evidence: ev('El plan de mantenimiento preventivo de la inyectora 4 no incluye mangueras hidráulicas.'),
    options: [
      { text: 'Porque las mangueras no están en el plan de mantenimiento preventivo.', next: 'w5', quality: 'good', effects: { prof: 20, evid: 10 } },
      {
        text: 'Porque el técnico de mantenimiento es descuidado.',
        next: 'w5',
        quality: 'bad',
        effects: { evid: -20 },
        feedback: 'Culpar a una persona detiene el análisis. Pregunta qué falló en el sistema.',
      },
    ],
  },
  {
    id: 'w5',
    speaker: 'Facilitador',
    text: '¿Por qué no están en el plan?',
    evidence: ev('El plan se copió del manual de otra máquina (sin sistema hidráulico de cierre) y nunca se revisó.'),
    options: [
      {
        text: 'Porque el plan se copió de otra máquina sin revisión técnica: no existe un proceso para validar planes de mantenimiento.',
        next: 'cm',
        quality: 'good',
        effects: { prof: 20, evid: 10 },
        feedback: 'Causa raíz sistémica: está bajo control de la organización y, si se corrige, el problema no vuelve.',
      },
      { text: 'Porque no hay presupuesto.', next: 'cm', quality: 'ok', effects: { evid: -10 }, feedback: 'La manguera cuesta poco; el problema es que nadie la incluyó en el plan.' },
    ],
  },
  {
    id: 'cm',
    title: 'Contramedida',
    speaker: 'Jefe de mantenimiento',
    text: '¿Qué contramedida propones?',
    options: [
      {
        text: 'Revisar los planes de las 12 inyectoras contra sus manuales, agregar componentes por vida útil y crear un procedimiento de validación de planes nuevos.',
        next: null,
        quality: 'good',
        effects: { evid: 10 },
        feedback: 'Ataca la causa raíz y previene recurrencias en otras máquinas.',
      },
      { text: 'Cambiar la manguera y limpiar el piso.', next: null, quality: 'ok', feedback: 'Es la contención inmediata necesaria, pero sin acción sobre el plan volverá a pasar.' },
      { text: 'Sancionar al técnico.', next: null, quality: 'bad', effects: { evid: -20 }, feedback: 'No resuelve nada y destruye la confianza para reportar problemas.' },
    ],
  },
]

const CASE_B: DScene[] = [
  {
    id: 'w1',
    title: 'Problema: el cliente recibió 800 carcasas negras en lugar de grises',
    speaker: 'Facilitador',
    text: '¿Por qué se despacharon carcasas negras?',
    evidence: ev('La orden de producción del lote decía “negro”. El pedido del cliente decía “gris”.'),
    options: [
      { text: 'Porque la orden de producción se emitió con el color equivocado.', next: 'w2', quality: 'good', effects: { prof: 20, evid: 10 } },
      { text: 'Porque el despachador no revisó.', next: 'w2', quality: 'ok', effects: { evid: -5 }, feedback: 'El despacho coincidió con la orden; el error viene de antes.' },
    ],
  },
  {
    id: 'w2',
    speaker: 'Facilitador',
    text: '¿Por qué la orden salió con el color equivocado?',
    evidence: ev('El planeador transcribe a mano los pedidos del correo al ERP.'),
    options: [
      { text: 'Porque el pedido se transcribe manualmente del correo al ERP.', next: 'w3', quality: 'good', effects: { prof: 20, evid: 10 } },
      {
        text: 'Porque el planeador estaba distraído.',
        next: 'w3',
        quality: 'bad',
        effects: { evid: -20 },
        feedback: 'Todos nos distraemos: un proceso robusto no debe depender de la atención perfecta.',
      },
    ],
  },
  {
    id: 'w3',
    speaker: 'Facilitador',
    text: '¿Por qué se transcribe a mano?',
    evidence: ev('El cliente envía pedidos en PDF con códigos propios; el ERP usa otros códigos de color.'),
    options: [
      { text: 'Porque los códigos del cliente y los del ERP no están homologados.', next: 'w4', quality: 'good', effects: { prof: 20, evid: 10 } },
      { text: 'Porque el ERP es malo.', next: 'w4', quality: 'ok', effects: { evid: -5 } },
    ],
  },
  {
    id: 'w4',
    speaker: 'Facilitador',
    text: '¿Por qué no están homologados?',
    evidence: ev('La tabla de equivalencias existe en una hoja personal del planeador anterior; no está en el ERP.'),
    options: [
      { text: 'Porque la tabla de equivalencias no está en el sistema y el conocimiento quedó en una persona.', next: 'w5', quality: 'good', effects: { prof: 20, evid: 10 } },
      { text: 'Porque el cliente cambia los códigos.', next: 'w5', quality: 'bad', effects: { evid: -15 }, feedback: 'Los códigos del cliente no han cambiado en 4 años.' },
    ],
  },
  {
    id: 'w5',
    speaker: 'Facilitador',
    text: '¿Por qué quedó solo en una persona?',
    evidence: ev('No hay procedimiento de alta de productos de clientes ni verificación del pedido antes de liberar la orden.'),
    options: [
      { text: 'Porque no existe un procedimiento de alta de referencias del cliente ni una verificación pedido-orden.', next: 'cm', quality: 'good', effects: { prof: 20, evid: 10 } },
      { text: 'Porque la empresa no capacita.', next: 'cm', quality: 'ok', effects: { evid: -5 } },
    ],
  },
  {
    id: 'cm',
    title: 'Contramedida',
    speaker: 'Gerente comercial',
    text: '¿Qué contramedida propones?',
    options: [
      {
        text: 'Cargar la tabla de equivalencias en el ERP, validar automáticamente pedido vs. orden (poka-yoke) y crear el procedimiento de alta de referencias.',
        next: null,
        quality: 'good',
        feedback: 'El error ya no depende de la memoria de nadie.',
      },
      { text: 'Pedirle al planeador que revise dos veces.', next: null, quality: 'ok', feedback: 'La doble revisión ayuda poco: la inspección humana detecta cerca del 80 % de los errores.' },
    ],
  },
]

function Runner({ scenes, onDone }: { scenes: DScene[]; onDone: (s: number) => void }) {
  const d = useDialogue(scenes, METERS, 'w1')
  const score = (d.result.goodCount / scenes.length) * 70 + (d.result.meters.evid / 100) * 30
  if (d.finished)
    return (
      <div className="stack">
        <ScoreCard score={score} detail={`${d.result.goodCount} de ${scenes.length} respuestas apoyadas en evidencia`} onRetry={d.reset} />
        <Feedback tone="info">
          Cadena causal:{' '}
          {d.result.path.filter((p) => p.option.quality === 'good').length >= 5
            ? 'completa, del síntoma a una causa sistémica.'
            : 'incompleta. Revisa los pasos donde la respuesta no se apoyó en la evidencia.'}
        </Feedback>
        <ol>
          {d.result.path.map((p, i) => (
            <li key={i} style={{ color: p.option.quality === 'good' ? 'var(--good-ink)' : p.option.quality === 'bad' ? 'var(--bad-ink)' : 'var(--warn-ink)' }}>
              {p.option.text}
            </li>
          ))}
        </ol>
      </div>
    )
  return <DialogueView d={d} meters={METERS} onFinish={() => onDone(score)} />
}

export default function CincoPorques() {
  const [c, setC] = useState<'a' | 'b'>('a')
  const { submit } = useScore()
  return (
    <>
      <Theory>
        <h4>5 porqués</h4>
        <p>Preguntar “¿por qué?” sucesivamente hasta llegar a una causa que, si se elimina, evita que el problema vuelva. Cinco es una guía, no una regla.</p>
        <h4>Reglas</h4>
        <ul>
          <li>Cada respuesta se basa en lo observado en el lugar (genchi genbutsu), no en suposiciones.</li>
          <li>Nunca termina en una persona: pregunta qué falló en el sistema.</li>
          <li>Verifica la cadena al revés con “por lo tanto”.</li>
          <li>La causa raíz debe estar bajo control de la organización.</li>
        </ul>
        <h4>Cómo usar el simulador</h4>
        <p>Elige un caso. En cada nivel lee la evidencia y escoge la respuesta que se apoya en ella. Al final propones la contramedida.</p>
      </Theory>
      <div className="row mb">
        <Seg
          value={c}
          onChange={setC}
          options={[
            { value: 'a', label: 'Caso 1: fuga de aceite' },
            { value: 'b', label: 'Caso 2: color equivocado' },
          ]}
        />
      </div>
      {c === 'a' ? <Runner key="a" scenes={CASE_A} onDone={submit} /> : <Runner key="b" scenes={CASE_B} onDone={submit} />}
    </>
  )
}

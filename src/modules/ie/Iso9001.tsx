import { useState } from 'react'
import { Feedback, Panel, Quiz, ScoreCard, Tabs, Theory } from '../../components/ui'
import { useScore } from '../../components/score'
import { SortingBoard } from '../../components/SortingBoard'

interface Finding {
  id: string
  text: string
  sev: 'mayor' | 'menor' | 'obs' | 'conf'
  clause: string
  why: string
}
const FINDINGS: Finding[] = [
  {
    id: 'f1',
    text: 'No existe ningún proceso de auditoría interna: en tres años no se ha realizado ninguna auditoría.',
    sev: 'mayor',
    clause: '9',
    why: 'Ausencia total de un requisito (9.2): falla sistémica del sistema.',
  },
  {
    id: 'f2',
    text: 'Un calibrador de la inspección final tiene la etiqueta de calibración vencida hace dos semanas; los demás están al día.',
    sev: 'menor',
    clause: '7',
    why: 'Falla puntual en recursos de seguimiento y medición (7.1.5).',
  },
  {
    id: 'f3',
    text: 'La política de calidad está publicada, firmada por la gerencia y los operarios entrevistados explican cómo contribuyen a ella.',
    sev: 'conf',
    clause: '5',
    why: 'Evidencia de liderazgo y política comunicada (5.2).',
  },
  {
    id: 'f4',
    text: 'El producto no conforme de la semana pasada se despachó al cliente sin autorización ni registro de concesión.',
    sev: 'mayor',
    clause: '8',
    why: 'Control de salidas no conformes (8.7) incumplido con impacto en el cliente.',
  },
  {
    id: 'f5',
    text: 'La matriz de riesgos y oportunidades existe, pero no se ha actualizado desde que se instaló la nueva inyectora.',
    sev: 'menor',
    clause: '6',
    why: 'El requisito existe pero no se mantiene ante cambios (6.1).',
  },
  {
    id: 'f6',
    text: 'La revisión por la dirección se hizo, pero el acta no menciona la satisfacción del cliente.',
    sev: 'menor',
    clause: '9',
    why: 'Falta una entrada obligatoria de la revisión por la dirección (9.3.2).',
  },
  {
    id: 'f7',
    text: 'Las instrucciones de trabajo de inyección están en el puesto, pero algunas fotos son poco claras y podrían mejorarse.',
    sev: 'obs',
    clause: '7',
    why: 'No hay incumplimiento; es una oportunidad de mejora en información documentada (7.5).',
  },
  {
    id: 'f8',
    text: 'El análisis del contexto identifica partes interesadas y sus requisitos, y se revisa cada año.',
    sev: 'conf',
    clause: '4',
    why: 'Contexto y partes interesadas (4.1, 4.2) correctamente gestionados.',
  },
  {
    id: 'f9',
    text: 'Tres acciones correctivas de reclamos del cliente se cerraron sin verificar su eficacia.',
    sev: 'menor',
    clause: '10',
    why: 'No conformidad y acción correctiva (10.2) sin evaluación de eficacia.',
  },
  {
    id: 'f10',
    text: 'El proveedor de resina no ha sido evaluado nunca, aunque es el único y crítico para el producto.',
    sev: 'mayor',
    clause: '8',
    why: 'Control de proveedores externos (8.4) ausente para un insumo crítico.',
  },
  {
    id: 'f11',
    text: 'Los objetivos de calidad son medibles, pero el tablero se actualiza con dos meses de retraso.',
    sev: 'obs',
    clause: '6',
    why: 'Se cumple el requisito; el retraso es un riesgo a vigilar (6.2).',
  },
  {
    id: 'f12',
    text: 'Se encontraron registros de competencia para todo el personal del laboratorio, con evaluación de eficacia de la formación.',
    sev: 'conf',
    clause: '7',
    why: 'Competencia (7.2) demostrada.',
  },
]
const SEV_CATS = [
  { id: 'mayor', label: 'No conformidad mayor', hint: 'falla sistémica o riesgo grave para el producto o el cliente' },
  { id: 'menor', label: 'No conformidad menor', hint: 'incumplimiento puntual de un requisito' },
  { id: 'obs', label: 'Observación', hint: 'oportunidad de mejora, sin incumplimiento' },
  { id: 'conf', label: 'Conforme', hint: 'evidencia de cumplimiento' },
]
const CLAUSES = [
  { id: '4', label: '4 Contexto', hint: 'Planificar' },
  { id: '5', label: '5 Liderazgo', hint: 'Planificar' },
  { id: '6', label: '6 Planificación', hint: 'Planificar' },
  { id: '7', label: '7 Apoyo', hint: 'Hacer' },
  { id: '8', label: '8 Operación', hint: 'Hacer' },
  { id: '9', label: '9 Evaluación del desempeño', hint: 'Verificar' },
  { id: '10', label: '10 Mejora', hint: 'Actuar' },
]

export default function Iso9001() {
  const [tab, setTab] = useState<'sev' | 'clause' | 'proc'>('sev')
  const [s1, setS1] = useState<number | null>(null)
  const [s2, setS2] = useState<number | null>(null)
  const [s3, setS3] = useState<number | null>(null)
  const { submit } = useScore()
  const report = (a: number | null, b: number | null, c: number | null) => submit((a ?? 0) * 0.4 + (b ?? 0) * 0.4 + (c ?? 0) * 0.2)
  const majors = FINDINGS.filter((f) => f.sev === 'mayor').length

  return (
    <>
      <Theory>
        <h4>ISO 9001:2015</h4>
        <p>
          Norma de requisitos para un sistema de gestión de la calidad. Se basa en el enfoque a procesos, el pensamiento basado en riesgos y el ciclo PHVA. Los requisitos certificables están en los
          capítulos 4 a 10:
        </p>
        <ul>
          {CLAUSES.map((c) => (
            <li key={c.id}>
              <strong>{c.label}</strong> · {c.hint}
            </li>
          ))}
        </ul>
        <h4>Auditoría (ISO 19011)</h4>
        <p>
          El auditor compara evidencia objetiva contra criterios. Un hallazgo puede mostrar conformidad o no conformidad; las observaciones señalan riesgos u oportunidades sin incumplimiento. Una no
          conformidad mayor (falla sistémica, requisito ausente o riesgo grave para el cliente) suele impedir la certificación hasta corregirse.
        </p>
        <p>Eres auditor interno de Termoplásticos Andinos antes de la auditoría de certificación. Clasifica los 12 hallazgos de tu informe.</p>
      </Theory>
      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'sev', label: `1. Gravedad${s1 !== null ? ' ✓' : ''}` },
          { id: 'clause', label: `2. Capítulo de la norma${s2 !== null ? ' ✓' : ''}` },
          { id: 'proc', label: `3. Proceso de auditoría${s3 !== null ? ' ✓' : ''}` },
        ]}
      />
      {tab === 'sev' && (
        <Panel title="¿Qué tipo de hallazgo es cada uno?">
          <SortingBoard
            items={FINDINGS.map((f) => ({ id: f.id, text: f.text, answer: f.sev, why: f.why }))}
            categories={SEV_CATS}
            columns={4}
            onScore={(s) => {
              setS1(s)
              report(s, s2, s3)
            }}
          />
        </Panel>
      )}
      {tab === 'clause' && (
        <Panel title="¿A qué capítulo de la norma corresponde cada hallazgo?">
          <SortingBoard
            items={FINDINGS.map((f) => ({ id: f.id, text: f.text, answer: f.clause, why: f.why }))}
            categories={CLAUSES}
            columns={4}
            onScore={(s) => {
              setS2(s)
              report(s1, s, s3)
            }}
          />
        </Panel>
      )}
      {tab === 'proc' && (
        <Panel title="Proceso de auditoría y certificación">
          <Quiz
            questions={[
              {
                q: `Tu informe tiene ${majors} no conformidades mayores. ¿Qué recomiendas a la gerencia?`,
                options: [
                  'Ir a la auditoría de certificación como está previsto',
                  'Corregir las mayores y demostrar la eficacia antes de la auditoría de certificación',
                  'Ocultar los hallazgos para no preocupar al auditor externo',
                  'Pedir que el auditor externo las clasifique como observaciones',
                ],
                answer: 1,
                why: 'Una no conformidad mayor abierta normalmente impide la certificación. Hay que corregir, eliminar la causa y tener evidencia de eficacia.',
              },
              {
                q: '¿Qué distingue una corrección de una acción correctiva?',
                options: [
                  'Son lo mismo',
                  'La corrección elimina la no conformidad detectada; la acción correctiva elimina su causa para que no se repita',
                  'La acción correctiva es más barata',
                  'La corrección la hace la dirección',
                ],
                answer: 1,
                why: 'Ejemplo: recalibrar el calibrador vencido es corrección; cambiar el sistema de alertas de calibración es acción correctiva.',
              },
              {
                q: 'Durante la auditoría, un jefe de área dice «eso siempre lo hacemos», pero no hay registros. ¿Cómo lo trata el auditor?',
                options: [
                  'Lo acepta como evidencia',
                  'Busca evidencia objetiva (registros, observación, entrevistas a varias personas) antes de concluir',
                  'Lo marca como no conformidad mayor de inmediato',
                  'Lo ignora',
                ],
                answer: 1,
                why: 'Las conclusiones de auditoría se basan en evidencia objetiva verificable, no en afirmaciones.',
              },
              {
                q: '¿Qué capítulo exige determinar los riesgos y oportunidades del sistema?',
                options: ['4', '6', '8', '10'],
                answer: 1,
                why: 'El 6.1 pide acciones para abordar riesgos y oportunidades.',
              },
            ]}
            onDone={(s) => {
              setS3(s)
              report(s1, s2, s)
            }}
          />
        </Panel>
      )}
      {s1 !== null && s2 !== null && s3 !== null && (
        <div className="mt">
          <ScoreCard score={s1 * 0.4 + s2 * 0.4 + s3 * 0.2} detail={`Gravedad ${Math.round(s1)} · capítulos ${Math.round(s2)} · proceso ${Math.round(s3)} (pesos 40/40/20)`} />
        </div>
      )}
      {s1 !== null && s1 < 70 && tab === 'sev' && (
        <Feedback tone="info">Pregúntate: ¿falta el requisito por completo o hay riesgo directo para el cliente (mayor)? ¿O es un caso aislado (menor)?</Feedback>
      )}
    </>
  )
}

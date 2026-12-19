import { useEffect, useRef } from 'react'
import { Gift } from 'lucide-react'

const colors = [
  '#b83438',
  '#f9deac',
  '#286458',
  '#f89a86',
  '#942a31',
  '#ffe7bd',
  '#18483f',
  '#ef705c',
]
function paint(canvas: HTMLCanvasElement, names: string[]) {
  const ctx = canvas.getContext('2d')!
  const angle = (2 * Math.PI) / names.length
  ctx.setTransform(3, 0, 0, 3, 600, 600)
  ctx.clearRect(-200, -200, 400, 400)
  ctx.rotate(-Math.PI / 2)
  names.forEach((name, i) => {
    ctx.save()
    ctx.rotate(i * angle)
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.arc(0, 0, 199, -angle / 2, angle / 2)
    ctx.closePath()
    const color = i === names.length - 1 && i % 8 === 0 ? 2 : i % 8
    ctx.fillStyle = colors[color]
    ctx.fill()
    ctx.lineWidth = 1.6
    ctx.strokeStyle = '#fce2ad'
    ctx.stroke()
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillStyle = color % 2 === 0 ? '#fff4d9' : '#163f37'
    const size = names.length > 24 ? 13 : names.length > 15 ? 16 : 20
    ctx.font = 'bold ' + size + 'px "DM Sans Variable", sans-serif'
    let label = name
    while (label.length > 1 && ctx.measureText(label + (label === name ? '' : '…')).width > 126)
      label = label.slice(0, -1)
    ctx.fillText(label === name ? name : label + '…', 120, 0)
    ctx.beginPath()
    ctx.arc(187, 0, 2.6, 0, 2 * Math.PI)
    ctx.fill()
    ctx.restore()
  })
}
export function Wheel({
  names,
  rotation = 0,
  landing = false,
}: {
  names: string[]
  rotation?: number
  landing?: boolean
}) {
  const ref = useRef<HTMLCanvasElement>(null)
  const label = JSON.stringify(names)
  useEffect(() => {
    const draw = () => {
      if (ref.current) paint(ref.current, JSON.parse(label))
    }
    draw()
    document.fonts.ready.then(draw)
  }, [label])
  return (
    <div className={'wheel-wrap ' + (landing ? 'preview' : '')} aria-hidden="true">
      <div className="wheel">
        {Array.from({ length: 32 }, (_, i) => (
          <i className="bulb" key={i} style={{ transform: 'rotate(' + i * 11.25 + 'deg)' }} />
        ))}
        <canvas
          ref={ref}
          width={1200}
          height={1200}
          style={{ transform: 'rotate(' + rotation + 'deg)' }}
        />
        <div className="hub">
          <Gift strokeWidth={1.8} />
        </div>
      </div>
      <div className="pointer">
        <b />
      </div>
      <i className="spark sp1">✦</i>
      <i className="spark sp2">✦</i>
      <i className="spark sp3">✦</i>
    </div>
  )
}

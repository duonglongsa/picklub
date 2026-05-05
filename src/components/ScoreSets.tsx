export interface ScoreSetsProps {
  /** Array of score tuples, e.g. [[11, 7], [9, 11], [11, 5]] */
  sets: [number, number][]
}

export function ScoreSets({ sets }: ScoreSetsProps) {
  return (
    <span className="score">
      {sets.map((s, i) => {
        const isWin = s[0] > s[1]
        return (
          <span
            key={i}
            className={`score-set ${isWin ? 'win-set' : 'loss-set'}`}
          >
            {s[0]}-{s[1]}
          </span>
        )
      })}
    </span>
  )
}

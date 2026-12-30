// Only authored prose changes. In particular params.names are input to a note
// game, params.key sets the key signature and item IDs own the learner's scores.
const optionSources = new WeakMap()
export const originalOptions = options => optionSources.get(options) ?? options

export function translateCourse(course, text) {
  function item(source) {
    const copy = { ...source, title: text(source.title) }
    if (source.type === 'theory') {
      const p = source.params
      const options = p.options.map(text)
      optionSources.set(options, p.options)
      copy.params = { ...p, q: text(p.q), why: text(p.why), options }
    }
    return copy
  }
  function chapter(source) {
    return { ...source, title: text(source.title), items: source.items.map(item) }
  }
  function lesson(source) {
    const copy = { ...chapter(source), goal: text(source.goal), teach: source.teach.map(text) }
    if (source.tip) copy.tip = text(source.tip)
    const diagram = source.diagram
    if (diagram?.type === 'staff') {
      copy.diagram = { ...diagram, notes: diagram.notes.map(n => n.label ? { ...n, label: text(n.label) } : n) }
    }
    return copy
  }
  return { ...course, levels: course.levels.map(level => ({
    ...level, title: text(level.title), grade: text(level.grade), blurb: text(level.blurb),
    lessons: level.lessons.map(lesson), exam: chapter(level.exam)
  })) }
}

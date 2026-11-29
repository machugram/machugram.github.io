// @ts-ignore
import clipboardScript from "./scripts/clipboard.inline"
// @ts-ignore
import noisyNeighbourScript from "./scripts/noisy-neighbour.inline"
// @ts-ignore
import oneWordScript from "./scripts/one-word.inline"
import clipboardStyle from "./styles/clipboard.scss"
import { QuartzComponentConstructor, QuartzComponentProps } from "./types"

function Body({ children }: QuartzComponentProps) {
  return <div id="quartz-body">{children}</div>
}

Body.afterDOMLoaded = `${clipboardScript}\n${noisyNeighbourScript}\n${oneWordScript}`
Body.css = clipboardStyle

export default (() => Body) satisfies QuartzComponentConstructor

import { Link } from 'react-router-dom'
import { ArrowUpRight } from 'lucide-react'
import { InferenceWalkthrough, Scene } from '../components/InferenceWalkthrough'
import { TrainingDiagram } from '../components/TrainingDiagram'

const details = [
  ['How are photos prepared?', 'The evaluation pipeline corrects image orientation, converts to RGB, resizes and center-crops to 224 × 224 pixels, then normalizes the color channels. Training uses random resized crops and horizontal flips to vary the examples.'],
  ['How does the network learn?', 'Cross-entropy loss penalizes assigning little probability to the correct material. Backpropagation computes gradients, which guide the AdamW optimizer. The learning rate drops from 0.001 to 0.0001 during fine-tuning. Frozen feature blocks stay in evaluation mode so their batch normalization statistics remain fixed.'],
  ['How was the classifier evaluated?', 'The project selected checkpoints by validation macro F1, using accuracy to break ties. Macro F1 gives each category equal weight. The selected fine-tuned classifier was then evaluated on 819 held-out images. These results do not measure multi-object detection.'],
  ['What can go wrong with detection?', 'YOLO11n learned to detect waste as one class. A separately trained MobileNetV2 assigns each crop a material. Overlap, poor lighting and small objects can lead to missing or inaccurate boxes. Neither confidence score guarantees correctness.'],
]

export function HowItWorks() {
  return (
    <article className="leading-relaxed">
      <title>How It Works | EcoVision AI</title>
      <p className="font-mono text-xs uppercase tracking-[0.16em] text-emerald-800">How it works</p>
      <h1 className="editorial mt-5 text-5xl leading-tight sm:text-7xl">One photo, <em className="text-emerald-700">two questions.</em></h1>
      <p className="mt-4 max-w-2xl text-lg">Classification asks what an image shows. Detection also asks where each object is. The trained pipeline filters overlapping boxes using a threshold selected on validation scenes, then adds padding around each crop to preserve context.</p>
      <p className="mt-7 text-sm text-stone-700">Illustrations only · The example boxes and labels are not model outputs.</p>
      <div className="mt-4 grid gap-8 border-b border-emerald-950/20 pb-12 md:grid-cols-2">
        <div>
          <Scene stage={3} />
          <h2 className="editorial mt-5 text-3xl">Classification</h2>
          <p className="mt-2">The classifier scores five materials for the entire image. A single bottle gives it a clearer subject than a mixed pile.</p>
        </div>
        <div>
          <Scene stage={1} />
          <h2 className="editorial mt-5 text-3xl">Object detection</h2>
          <p className="mt-2">Each rectangle is a bounding box. Its position and size describe the area occupied by one object, such as the bottle on the right.</p>
        </div>
      </div>
      <TrainingDiagram />
      <div className="mb-10 grid gap-5 border-t border-emerald-950/20 pt-8 md:grid-cols-2">
        <h2 className="editorial text-4xl">Training vs. inference</h2>
        <p><strong>Training</strong> uses labeled examples to adjust the model’s weights. <strong>Inference</strong> uses those saved weights to make predictions on new images. Uploading a photo for inference does not retrain the model.</p>
      </div>
      <InferenceWalkthrough />
      <section className="my-14 max-w-4xl">
        <h2 className="editorial mb-6 text-4xl">Technical details</h2>
        {details.map(([title, text]) => (
          <details key={title} className="border-t border-emerald-950/20">
            <summary className="cursor-pointer py-5 font-semibold hover:text-emerald-800">{title}</summary>
            <p className="pb-6">{text}</p>
          </details>
        ))}
        <div className="mt-6 flex flex-wrap gap-6 font-semibold text-emerald-800">
          <Link className="flex items-center gap-2 hover:underline" to="/research">Research &amp; Results <ArrowUpRight size={16} /></Link>
          <Link className="flex items-center gap-2 hover:underline" to="/detection">Explore the detection demo <ArrowUpRight size={16} /></Link>
        </div>
      </section>
    </article>
  )
}

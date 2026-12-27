import { BookOpen } from 'lucide-react'
import { Page } from '../components/Page'

export function Documentation() {
  return (
      <Page icon={BookOpen} title="Project Documentation"
        intro="A guide to the files behind the dataset, training run and evaluation.">
        <dl className="space-y-5 [&_dt]:font-bold [&_dt]:text-emerald-800">
          <div><dt>Environment and datasets</dt><dd>Start with README.md for Python setup and the RealWaste and TrashNet archives. The training script requires CUDA.</dd></div>
          <div><dt>Data preparation</dt><dd>scripts/prepare_dataset.py filters duplicates and creates the split manifest. waste_data.py defines the labels and image transforms.</dd></div>
          <div><dt>Training and evaluation</dt><dd>scripts/train_mobilenet.py trains the classifier and saves checkpoints. See reports/phase-3.md for metrics and reports/phase-3-curves.png for learning curves.</dd></div>
        </dl>
      </Page>
  )
}

import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { goBack, navigate } from '../../app/router';
import { Icon } from '../../components/Icon';
import { Link } from '../../components/Link';
import { PageHeader } from '../../components/PageHeader';
import { ProductEditor } from '../products/ProductEditor';
import { labelFlags, labelToFormValues } from '../products/productForm';
import { CropBox } from './CropBox';
import { prepareForOcr, WHOLE_PHOTO, type CropRect } from './image';
import { NUTRIENT_KEYS } from './labelParser';
import {
  getOcrStatus,
  OCR_DOWNLOAD_MB,
  releaseOcr,
  scanLabel,
  type OcrProgress,
  type ScanResult,
} from './ocr';

interface Photo {
  file: Blob;
  /** Object URL for showing the photo; revoked when the photo is replaced. */
  url: string;
}

type ScanState =
  | { step: 'pick'; error?: string }
  | { step: 'crop'; photo: Photo; crop: CropRect }
  | { step: 'reading'; photo: Photo; crop: CropRect; firstUse: boolean; progress: OcrProgress | null }
  | { step: 'review'; photo: Photo; crop: CropRect; result: ScanResult }
  | { step: 'failed'; photo: Photo; crop: CropRect; message: string };

/** Scan a nutrition label: photo → optional crop → on-device OCR → check and save. */
export function ScanPage() {
  const [state, setState] = useState<ScanState>({ step: 'pick' });
  const cameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);
  const cancelledRef = useRef(false);

  const photoUrl = state.step === 'pick' ? undefined : state.photo.url;
  useEffect(() => {
    if (!photoUrl) return;
    return () => URL.revokeObjectURL(photoUrl);
  }, [photoUrl]);

  // The reader uses about 100 MB while running; free it when leaving the screen.
  useEffect(() => () => void releaseOcr(), []);

  const choosePhoto = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = ''; // so the same photo can be chosen again
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setState({ step: 'pick', error: 'That file is not a photo. Choose a JPEG or PNG image.' });
      return;
    }
    setState({ step: 'crop', photo: { file, url: URL.createObjectURL(file) }, crop: WHOLE_PHOTO });
  };

  const read = async (photo: Photo, crop: CropRect) => {
    cancelledRef.current = false;
    const firstUse = (await getOcrStatus()) !== 'ready';
    setState({ step: 'reading', photo, crop, firstUse, progress: null });
    try {
      const image = await prepareForOcr(photo.file, crop);
      const result = await scanLabel(image, (progress) => {
        setState((current) => (current.step === 'reading' ? { ...current, progress } : current));
      });
      if (cancelledRef.current) return;
      setState({ step: 'review', photo, crop, result });
    } catch (error) {
      if (cancelledRef.current) return;
      console.error('Label scan failed', error);
      setState({
        step: 'failed',
        photo,
        crop,
        message: navigator.onLine
          ? "The label couldn't be read. Try a sharper, well-lit photo, or crop closer to the table."
          : `The label reader is downloaded the first time it is used (about ${OCR_DOWNLOAD_MB} MB). Connect to the internet and try again.`,
      });
    }
  };

  const cancelReading = () => {
    if (state.step !== 'reading') return;
    cancelledRef.current = true;
    void releaseOcr();
    setState({ step: 'crop', photo: state.photo, crop: state.crop });
  };

  const pickers = (
    <>
      <input ref={cameraRef} type="file" accept="image/*" capture="environment" hidden onChange={choosePhoto} />
      <input ref={galleryRef} type="file" accept="image/*" hidden onChange={choosePhoto} />
    </>
  );

  if (state.step === 'review') {
    const { result } = state;
    const read = NUTRIENT_KEYS.filter((key) => result.label.status[key] !== 'missing').length;
    const toCheck = Object.keys(labelFlags(result.label)).length;
    return (
      <>
        <PageHeader
          title="Check the values"
          backTo="/products"
          actions={
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setState({ step: 'crop', photo: state.photo, crop: state.crop })}
            >
              <Icon name="camera" size={18} />
              Rescan
            </button>
          }
        />
        <div className="notice notice-page" role="status">
          <Icon name="info" size={18} />
          <div>
            <p>
              Read {read} of {NUTRIENT_KEYS.length} values.{' '}
              {toCheck > 0
                ? 'Highlighted fields need a look; compare them with the label.'
                : 'Compare them with the label before saving.'}{' '}
              Then add the product's name.
            </p>
            {result.label.notes.length > 0 && (
              <ul className="notice-list">
                {result.label.notes.map((note) => (
                  <li key={note}>{note}</li>
                ))}
              </ul>
            )}
          </div>
        </div>
        <ProductEditor
          initialValues={labelToFormValues(result.label)}
          flags={labelFlags(result.label)}
          source="scan"
          submitLabel="Save product"
          onSaved={(id) => navigate(`/products/${id}`, { replace: true })}
          onCancel={() => goBack('/products')}
        />
        <details className="ocr-text card">
          <summary>What the scanner read</summary>
          <pre>{result.text.trim() || '(no text found)'}</pre>
        </details>
      </>
    );
  }

  if (state.step === 'pick') {
    return (
      <>
        <PageHeader title="Scan a label" backTo="/products" />
        {pickers}
        <section className="card">
          <h2 className="card-title">
            <Icon name="camera" />
            Photograph the nutrition table
          </h2>
          <ul className="bullet-list">
            <li>Lay the pack flat, in good light, without glare.</li>
            <li>Fill most of the photo with the table, and keep it sharp.</li>
            <li>You can crop the photo in the next step.</li>
          </ul>
          {state.error && (
            <p className="form-error" role="alert">
              <Icon name="alert" size={18} />
              {state.error}
            </p>
          )}
          <div className="stack scan-buttons">
            <button type="button" className="btn btn-primary btn-block" onClick={() => cameraRef.current?.click()}>
              <Icon name="camera" size={20} />
              Take a photo
            </button>
            <button type="button" className="btn btn-block" onClick={() => galleryRef.current?.click()}>
              <Icon name="image" size={20} />
              Choose from gallery
            </button>
          </div>
        </section>
        <p className="muted small center">
          The photo is read on your phone and is not saved or uploaded.{' '}
          <Link to="/products/new" replace>
            Enter the values by hand instead
          </Link>
        </p>
      </>
    );
  }

  const reading = state.step === 'reading' ? state : null;
  return (
    <>
      <PageHeader title="Scan a label" backTo="/products" />
      {pickers}
      {state.step === 'crop' && (
        <p className="muted small">
          Optional: drag the box or its corners around the nutrition table. A close crop reads
          best.
        </p>
      )}
      <div className={reading ? 'crop-wrap crop-busy' : 'crop-wrap'} aria-busy={Boolean(reading)}>
        <CropBox
          src={state.photo.url}
          value={state.crop}
          onChange={(crop) =>
            setState((current) => (current.step === 'crop' || current.step === 'failed' ? { ...current, crop } : current))
          }
          onImageError={() =>
            setState({ step: 'pick', error: "This photo can't be opened. Try a JPEG or PNG image." })
          }
        />
      </div>

      {state.step === 'failed' && (
        <p className="form-error" role="alert">
          <Icon name="alert" size={18} />
          {state.message}
        </p>
      )}

      {reading ? (
        <section className="card scan-progress" aria-live="polite">
          <p className="scan-progress-text">
            {reading.progress?.stage === 'reading'
              ? `Reading the label… ${Math.round(reading.progress.progress * 100)}%`
              : reading.firstUse
                ? `Downloading the label reader (about ${OCR_DOWNLOAD_MB} MB, only the first time)…`
                : 'Getting the label reader ready…'}
          </p>
          <div className="progress">
            <div
              className={reading.progress?.stage === 'reading' ? 'progress-bar' : 'progress-bar progress-indeterminate'}
              style={
                reading.progress?.stage === 'reading'
                  ? { width: `${Math.round(reading.progress.progress * 100)}%` }
                  : undefined
              }
            />
          </div>
          <button type="button" className="btn btn-block" onClick={cancelReading}>
            Cancel
          </button>
        </section>
      ) : (
        <div className="stack scan-buttons">
          <button
            type="button"
            className="btn btn-primary btn-block"
            onClick={() => void read(state.photo, state.crop)}
          >
            <Icon name="search" size={20} />
            {state.step === 'failed' ? 'Try again' : 'Read the label'}
          </button>
          <button type="button" className="btn btn-block" onClick={() => setState({ step: 'pick' })}>
            <Icon name="image" size={20} />
            Use another photo
          </button>
        </div>
      )}
    </>
  );
}

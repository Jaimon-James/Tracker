import { useMemo, useState } from 'react';
import { navigate } from '../../app/router';
import { Chips } from '../../components/Chips';
import { useConfirm } from '../../components/confirm';
import { DateField, TextField } from '../../components/fields';
import { Icon } from '../../components/Icon';
import { PageHeader } from '../../components/PageHeader';
import {
  addSplitTemplate,
  CUSTOM_PROGRAM,
  deleteSplitTemplate,
  TemplateNameTakenError,
  useSplitTemplates,
} from '../../db/splitTemplates';
import type { BodyPart, SplitTemplate } from '../../db/types';
import { createSession } from '../../db/workouts';
import { isISODate, todayISO } from '../../lib/dates';
import { BODY_PARTS } from '../../lib/exercises';
import { sessionTitle } from '../../lib/workout';

const sameParts = (a: readonly BodyPart[], b: readonly BodyPart[]) =>
  a.length === b.length && a.every((part) => b.includes(part));

/** Start a workout: pick a split template or the body parts, then the exercises follow. */
export function NewWorkoutPage() {
  const templates = useSplitTemplates();
  const confirm = useConfirm();
  const today = todayISO();
  const [date, setDate] = useState(today);
  const [parts, setParts] = useState<BodyPart[]>([]);
  const [template, setTemplate] = useState<SplitTemplate | null>(null);
  const [title, setTitle] = useState('');
  const [templateName, setTemplateName] = useState('');
  const [message, setMessage] = useState<{ tone: 'error' | 'ok'; text: string } | null>(null);
  const [dateError, setDateError] = useState<string>();

  const programs = useMemo(() => {
    const groups = new Map<string, SplitTemplate[]>();
    for (const item of templates ?? []) groups.set(item.program, [...(groups.get(item.program) ?? []), item]);
    return [...groups.entries()].sort(([a], [b]) => (a === CUSTOM_PROGRAM ? 1 : b === CUSTOM_PROGRAM ? -1 : 0));
  }, [templates]);

  const chooseTemplate = (item: SplitTemplate) => {
    setTemplate(item);
    setParts([...item.bodyParts]);
    setMessage(null);
  };

  const togglePart = (part: BodyPart) => {
    const next = parts.includes(part) ? parts.filter((value) => value !== part) : [...parts, part];
    // Keep the order of the list, so titles read "Chest + Triceps".
    const ordered = BODY_PARTS.map((option) => option.value).filter((value) => next.includes(value));
    setParts(ordered);
    if (template && !sameParts(template.bodyParts, ordered)) setTemplate(null);
    setMessage(null);
  };

  const saveTemplate = async () => {
    try {
      await addSplitTemplate(templateName, parts);
      setMessage({ tone: 'ok', text: `Saved “${templateName.trim()}” to your templates.` });
      setTemplateName('');
    } catch (error) {
      setMessage({
        tone: 'error',
        text: error instanceof TemplateNameTakenError ? error.message : 'Enter a name for the template.',
      });
    }
  };

  const removeTemplate = async (item: SplitTemplate) => {
    const confirmed = await confirm({
      title: 'Delete this template?',
      message: `“${item.name}” will be removed from your templates. Workouts already logged stay.`,
      confirmLabel: 'Delete',
      destructive: true,
    });
    if (confirmed && item.id !== undefined) {
      await deleteSplitTemplate(item.id);
      if (template?.id === item.id) setTemplate(null);
    }
  };

  const start = async () => {
    if (!isISODate(date) || date > today) {
      setDateError("Choose today or an earlier day.");
      return;
    }
    const id = await createSession({
      date,
      bodyParts: parts,
      title: title.trim() || template?.name || sessionTitle(parts),
      ...(template?.id !== undefined ? { templateId: template.id } : {}),
    });
    navigate(`/workout/${id}`, { replace: true });
  };

  const canSaveTemplate = parts.length > 0 && !(templates ?? []).some((item) => sameParts(item.bodyParts, parts));

  return (
    <>
      <PageHeader title="Start a workout" backTo="/workout" />

      <section className="card form" aria-labelledby="templates-title">
        <h2 className="card-title" id="templates-title">
          Templates
        </h2>
        {programs.map(([program, items]) => (
          <div key={program} className="template-group">
            <p className="field-label" id={`program-${program.replace(/\W+/g, '-')}`}>
              {program}
            </p>
            {program === CUSTOM_PROGRAM ? (
              <ul className="custom-templates">
                {items.map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      className="chip"
                      aria-pressed={template?.id === item.id}
                      onClick={() => chooseTemplate(item)}
                    >
                      {item.name}
                    </button>
                    <button
                      type="button"
                      className="icon-btn"
                      aria-label={`Delete template ${item.name}`}
                      onClick={() => void removeTemplate(item)}
                    >
                      <Icon name="x" size={18} />
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <Chips
                labelledBy={`program-${program.replace(/\W+/g, '-')}`}
                options={items.map((item) => ({ value: String(item.id), label: item.name }))}
                value={template ? String(template.id) : ''}
                onSelect={(value) => {
                  const item = items.find((candidate) => String(candidate.id) === value);
                  if (item) chooseTemplate(item);
                }}
              />
            )}
          </div>
        ))}
      </section>

      <section className="card form" aria-labelledby="parts-title">
        <h2 className="card-title" id="parts-title">
          Body parts
        </h2>
        <p className="muted small" id="parts-hint">
          Pick one or more, for example Chest + Triceps.
        </p>
        <Chips labelledBy="parts-title" options={BODY_PARTS} values={parts} onSelect={togglePart} />
        {canSaveTemplate && (
          <div className="save-template">
            <TextField
              id="template-name"
              label="Save as a template"
              optional
              placeholder={sessionTitle(parts)}
              maxLength={40}
              value={templateName}
              onChange={setTemplateName}
            />
            <button type="button" className="btn" onClick={() => void saveTemplate()} disabled={!templateName.trim()}>
              Save template
            </button>
          </div>
        )}
        {message && (
          <p className={message.tone === 'error' ? 'form-error' : 'notice'} role="status">
            <Icon name={message.tone === 'error' ? 'alert' : 'check'} size={18} />
            <span>{message.text}</span>
          </p>
        )}
      </section>

      <section className="card form" aria-label="Details">
        <TextField
          id="workout-title"
          label="Name"
          optional
          maxLength={60}
          placeholder={template?.name ?? (parts.length > 0 ? sessionTitle(parts) : 'For example: Push')}
          value={title}
          onChange={setTitle}
        />
        <DateField
          id="workout-date"
          label="Day"
          value={date}
          max={today}
          onChange={(value) => {
            setDate(value);
            setDateError(undefined);
          }}
          hint="Log a past workout by choosing its day."
          error={dateError}
        />
      </section>

      <button
        type="button"
        className="btn btn-primary btn-block btn-lg"
        disabled={parts.length === 0}
        onClick={() => void start()}
      >
        <Icon name="play" size={20} />
        Start workout
      </button>
      {parts.length === 0 && <p className="muted small center">Choose a template or at least one body part.</p>}
    </>
  );
}

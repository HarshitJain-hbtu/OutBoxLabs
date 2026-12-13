import { ChangeEvent, FormEvent, useEffect, useMemo, useState } from 'react';
import { scheduleEmails } from '../api/emails';
import { parseEmailsText } from '../utils/parseEmails';
import { Button } from './ui/Button';
import { Input } from './ui/Input';
import { Modal } from './ui/Modal';
import { Textarea } from './ui/Textarea';

interface ComposeModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess: (count: number) => void;
  onError: (message: string) => void;
}

function defaultStartTimeLocal(): string {
  const d = new Date(Date.now() + 60_000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

export function ComposeModal({ open, onClose, onSuccess, onError }: ComposeModalProps) {
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [rawRecipients, setRawRecipients] = useState('');
  const [startTime, setStartTime] = useState(defaultStartTimeLocal);
  const [delaySeconds, setDelaySeconds] = useState('2');
  const [hourlyLimit, setHourlyLimit] = useState('100');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setStartTime(defaultStartTimeLocal());
    }
  }, [open]);

  const parsed = useMemo(() => parseEmailsText(rawRecipients), [rawRecipients]);

  const errors = useMemo(() => {
    const e: Record<string, string> = {};
    if (subject.trim().length === 0) e.subject = 'Subject is required';
    else if (subject.trim().length > 200) e.subject = 'Max 200 characters';

    if (body.trim().length === 0) e.body = 'Body is required';
    else if (body.trim().length > 10000) e.body = 'Max 10000 characters';

    if (parsed.valid.length === 0) e.recipients = 'Upload a CSV/TXT or paste at least 1 valid email';

    const startMs = new Date(startTime).getTime();
    if (!startTime || Number.isNaN(startMs)) e.startTime = 'Valid start time required';
    else if (startMs < Date.now() - 60_000) e.startTime = 'Cannot be more than 1 minute in the past';

    const delay = Number(delaySeconds);
    if (Number.isNaN(delay) || delay < 2) e.delaySeconds = 'Minimum delay is 2 seconds';

    const limit = Number(hourlyLimit);
    if (Number.isNaN(limit) || limit < 1 || limit > 10000) {
      e.hourlyLimit = 'Must be between 1 and 10000';
    }
    return e;
  }, [subject, body, parsed.valid.length, startTime, delaySeconds, hourlyLimit]);

  const isValid = Object.keys(errors).length === 0;

  const handleFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setRawRecipients(text);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!isValid || submitting) return;
    setSubmitting(true);
    try {
      const res = await scheduleEmails({
        subject: subject.trim(),
        body: body.trim(),
        recipients: parsed.valid,
        startTime: new Date(startTime).toISOString(),
        delayBetweenMs: Math.round(Number(delaySeconds) * 1000),
        hourlyLimit: Math.round(Number(hourlyLimit)),
      });
      onSuccess(res.count);
      setSubject('');
      setBody('');
      setRawRecipients('');
      onClose();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to schedule emails');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Compose new email">
      <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <div className="flex flex-col gap-4">
          <Input
            id="compose-subject"
            label="Subject"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="Quick follow-up"
            error={errors.subject}
          />
          <Textarea
            id="compose-body"
            label="Body"
            rows={7}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Write your message..."
            error={errors.body}
          />
        </div>

        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium text-[#6B665E]">Recipients (CSV / TXT)</label>
            <input
              type="file"
              accept=".csv,.txt"
              onChange={handleFileUpload}
              className="block w-full cursor-pointer rounded-[8px] border border-[#E6E1D8] bg-[#FAF8F4] px-3 py-2 text-xs text-[#6B665E] file:mr-3 file:rounded file:border-0 file:bg-white file:px-2.5 file:py-1 file:text-xs file:font-medium file:text-[#1F1D1A]"
            />
            <Textarea
              rows={3}
              value={rawRecipients}
              onChange={(e) => setRawRecipients(e.target.value)}
              placeholder="Or paste emails separated by commas or newlines"
              error={errors.recipients}
            />
            {rawRecipients.trim().length > 0 && (
              <p className="text-xs text-[#6B665E]">
                {parsed.valid.length} valid emails detected
                {parsed.invalidCount > 0 ? ` · ${parsed.invalidCount} invalid skipped` : ''}
              </p>
            )}
          </div>

          <Input
            id="compose-start"
            label="Start time"
            type="datetime-local"
            value={startTime}
            onChange={(e) => setStartTime(e.target.value)}
            error={errors.startTime}
          />

          <div className="grid grid-cols-2 gap-3">
            <Input
              id="compose-delay"
              label="Delay (seconds)"
              type="number"
              min={2}
              value={delaySeconds}
              onChange={(e) => setDelaySeconds(e.target.value)}
              error={errors.delaySeconds}
            />
            <Input
              id="compose-limit"
              label="Hourly limit"
              type="number"
              min={1}
              max={10000}
              value={hourlyLimit}
              onChange={(e) => setHourlyLimit(e.target.value)}
              error={errors.hourlyLimit}
            />
          </div>

          <div className="mt-auto flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={!isValid} loading={submitting}>
              Schedule
            </Button>
          </div>
        </div>
      </form>
    </Modal>
  );
}

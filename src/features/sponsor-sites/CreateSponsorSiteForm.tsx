import { useId, useState, type FormEvent } from 'react';
import { TextAreaField, TextField } from '@/components/form';
import { DrawerActions, DrawerPanel, DrawerSection } from '@/components/overlay';
import { notify } from '@/store';
import { useSponsorSiteRegistry, type SponsorSite } from './site-registry.store';

interface Props { onDone: () => void }
type Investigator = SponsorSite['investigators'][number];
type FieldErrors = { name?: string; location?: string; address?: string; investigators?: Record<number, { name?: string; email?: string }> };

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Uses the same drawer, form fields, sections and sticky action footer as Create Project. */
export function CreateSponsorSiteForm({ onDone }: Props) {
  const formId = useId();
  const createSite = useSponsorSiteRegistry(s => s.createSite);
  const sites = useSponsorSiteRegistry(s => s.sites);
  const [name, setName] = useState('');
  const [location, setLocation] = useState('');
  const [address, setAddress] = useState('');
  const [investigators, setInvestigators] = useState<Investigator[]>([{ name: '', email: '' }]);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [saving, setSaving] = useState(false);

  const updateInvestigator = (index: number, key: keyof Investigator, value: string) => {
    setInvestigators(current => current.map((person, i) => i === index ? { ...person, [key]: value } : person));
    setErrors(current => ({ ...current, investigators: { ...current.investigators, [index]: { ...current.investigators?.[index], [key]: undefined } } }));
  };

  const validate = (): FieldErrors => {
    const next: FieldErrors = {};
    if (!name.trim()) next.name = 'Site Name is required.';
    if (!location.trim()) next.location = 'Location is required.';
    if (!address.trim()) next.address = 'Complete Address is required.';
    investigators.forEach((person, index) => {
      const entry: { name?: string; email?: string } = {};
      if (!person.name.trim()) entry.name = 'Investigator Name is required.';
      if (!emailPattern.test(person.email.trim())) entry.email = 'Enter a valid investigator email.';
      if (entry.name || entry.email) {
        if (!next.investigators) next.investigators = {};
        next.investigators[index] = entry;
      }
    });
    const duplicates = investigators.map(i => i.email.trim().toLowerCase()).filter(Boolean);
    if (new Set(duplicates).size !== duplicates.length) {
      if (!next.investigators) next.investigators = {};
      const seen = new Set<string>();
      investigators.forEach((person, index) => {
        const email = person.email.trim().toLowerCase();
        if (seen.has(email)) next.investigators![index] = { ...next.investigators![index], email: 'Investigator email is already listed.' };
        seen.add(email);
      });
    }
    return next;
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const next = validate();
    setErrors(next);
    if (next.name || next.location || next.address || Object.keys(next.investigators ?? {}).length) return;
    setSaving(true);
    try {
      const result = createSite(name, location, address, investigators);
      if (result.startsWith('Created Site')) {
        notify.success(result);
        onDone();
      } else {
        notify.error(result);
        setErrors(current => ({ ...current, name: result.includes('already exists') ? result : current.name }));
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <DrawerPanel
      title="Create Site"
      subtitle="Register a Site under the Sponsor. Its Site ID is generated automatically."
      footer={<DrawerActions primaryLabel="Create Site" formId={formId} isBusy={saving} />}
    >
      <form id={formId} onSubmit={submit} noValidate className="flex flex-col gap-6">
        <DrawerSection title="Site Details" description="The Site can be reused across multiple Projects after activation.">
          <div className="form-grid">
            <TextField label="Site ID" readOnly value="Auto-generated on creation" hint="Assigned by the system and cannot be edited." />
            <TextField label="Site Name" isRequired value={name} error={errors.name} onChange={event => {setName(event.target.value); setErrors(current => ({...current, name:undefined}));}} />
            <TextField label="Location" isRequired value={location} error={errors.location} onChange={event => {setLocation(event.target.value); setErrors(current => ({...current, location:undefined}));}} />
            <TextField label="Site Status" readOnly value="Active" hint="Only Active Sites can be assigned to a Project." />
            <TextAreaField label="Complete Address" isRequired isFullWidth rows={4} value={address} error={errors.address}
              onChange={event => {setAddress(event.target.value); setErrors(current => ({...current, address:undefined}));}} />
          </div>
        </DrawerSection>
        <DrawerSection title="Investigator Details" description="One or more investigators may be associated with the same Site.">
          <div className="flex flex-col gap-4">
            {investigators.map((person, index) => (
              <div className="form-grid" key={index}>
                <TextField label={`Investigator ${index + 1} Name`} isRequired value={person.name}
                  error={errors.investigators?.[index]?.name}
                  onChange={event => updateInvestigator(index, 'name', event.target.value)} />
                <TextField label="Email ID" isRequired type="email" value={person.email}
                  error={errors.investigators?.[index]?.email}
                  onChange={event => updateInvestigator(index, 'email', event.target.value)} />
                {investigators.length > 1 && (
                  <div className="col-span-full">
                    <button type="button" className="btn btn-secondary btn-sm"
                      onClick={() => {setInvestigators(current => current.filter((_, i) => i !== index));setErrors(current => ({...current, investigators:undefined}));}}>
                      Remove Investigator {index + 1}
                    </button>
                  </div>
                )}
              </div>
            ))}
            <button type="button" className="btn btn-secondary self-start"
              onClick={() => setInvestigators(current => [...current, {name:'', email:''}])}>
              + Add Another Investigator
            </button>
          </div>
        </DrawerSection>
      </form>
    </DrawerPanel>
  );
}

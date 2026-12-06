type Option = { value: string; label: string };
export function ChoiceButtons({ label, value, options, onChange, className = "" }: {
  label: string; value: string; options: Option[]; onChange: (value: string) => void; className?: string;
}) {
  return <fieldset className={`choice-group ${className}`}>
    <legend>{label}</legend>
    <div className="choice-buttons">
      {options.map((option) => <button key={option.value} type="button"
        aria-pressed={value === option.value} onClick={() => onChange(option.value)}>{option.label}</button>)}
    </div>
  </fieldset>;
}


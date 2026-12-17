// Every component in every state, on one page. Mock data.

import { useState, type ReactElement, type ReactNode } from 'react';
import { Amount } from '../src/components/ui/Amount';
import { Button } from '../src/components/ui/Button';
import { Chip } from '../src/components/ui/Chip';
import { DayTotal } from '../src/components/ui/DayTotal';
import { EmptyState } from '../src/components/ui/EmptyState';
import { EntryRow } from '../src/components/ui/EntryRow';
import { Field } from '../src/components/ui/Field';
import { Group, GroupPad, Item } from '../src/components/ui/Group';
import { PageHeader } from '../src/components/ui/PageHeader';
import { Segmented } from '../src/components/ui/Segmented';
import { Keypad } from '../src/components/ui/Keypad';
import { Sheet } from '../src/components/ui/Sheet';
import { Status } from '../src/components/ui/Status';
import { UndoBar } from '../src/components/ui/UndoBar';

const noop = () => undefined;

function State({ name, children }: { name: string; children: ReactNode }): ReactElement {
  return (
    <div className="state">
      <h3>{name}</h3>
      {children}
    </div>
  );
}

export function Components(): ReactElement {
  const [digits, setDigits] = useState('120');
  const [sheet, setSheet] = useState(new URLSearchParams(window.location.search).has('sheet'));
  const [category, setCategory] = useState('Food');
  const [theme, setTheme] = useState('system');

  return (
    <main>
      <h2>Amount</h2>
      <State name="default">
        <Amount caption="Spent today" value="₹192">
          3 entries
        </Amount>
      </State>
      <State name="typing income">
        <Amount caption="Income" value="+₹1,20,000" income>
          Tap what it was for
        </Amount>
      </State>
      <State name="error">
        <Amount caption="Spent today" value="₹192" error="Type an amount first" />
      </State>
      <State name="loading (space kept, no ₹0)">
        <Amount caption="Spent today" value={null} />
      </State>

      <h2>Page header, groups and rows</h2>
      <State name="header with back and an action">
        <PageHeader title="Personal" back={{ href: '#', label: 'Books' }} action={{ label: 'Manage', onClick: noop }} />
      </State>
      <State name="group: a name, an action, a destructive action, a value, a link">
        <Group title="Account" footer="Rows are separated by hairlines.">
          <Item strong label="Raheem" detail="Guest account" />
          <Item label="Back up now" detail="Waiting for a connection to back up." tone="accent" onClick={noop} />
          <Item label="Delete account" tone="danger" onClick={noop} />
          <Item label="Version" value="c113343" detail="Released 17 Dec 2026" />
          <Item label="Privacy" href="#" chevron />
        </Group>
      </State>
      <State name="segmented">
        <Group title="Appearance">
          <GroupPad>
            <Segmented
              label="Theme"
              value={theme}
              onChange={setTheme}
              options={[
                { value: 'system', label: 'Phone' },
                { value: 'light', label: 'Light' },
                { value: 'dark', label: 'Dark' },
              ]}
            />
          </GroupPad>
        </Group>
      </State>

      <h2>Keypad</h2>
      <State name="live, try it">
        <p className="live">{digits || 'empty'}</p>
        <Keypad onChange={setDigits} onSave={noop} ready={Boolean(Number(digits))} />
      </State>
      <State name="key: default · pressed · focused; Save: pressed">
        <div className="ui-pad">
          <button type="button" className="ui-key">
            7
          </button>
          <button type="button" className="ui-key" data-state="pressed">
            8
          </button>
          <button type="button" className="ui-key" data-state="focus">
            9
          </button>
        </div>
        <button type="button" className="ui-save" data-ready data-state="pressed">
          Save ₹120
        </button>
      </State>
      <State name="disabled">
        <Keypad onChange={noop} onSave={noop} ready={false} disabled />
      </State>

      <h2>Frequent-expense chip</h2>
      <State name="default · pressed · focused">
        <div className="ui-chips">
          <Chip word="chai" amount="₹12" />
          <Chip word="bus" amount="₹40" data-state="pressed" />
          <Chip word="lunch" amount="₹140" data-state="focus" />
        </div>
      </State>
      <State name="disabled · other · while typing">
        <div className="ui-chips">
          <Chip word="auto" amount="₹60" disabled />
          <Chip word="Other…" other />
          <Chip word="milk" />
        </div>
      </State>

      <State name="chosen (with an amount)">
        <div className="ui-chips">
          <Chip word="chai" amount="₹12" aria-pressed />
        </div>
      </State>

      <h2>Entry row and day total</h2>
      <State name="default · newest with Undo · income">
        <DayTotal label="Today" spent="₹192" income="₹5,000" />
        <ul className="ui-rows">
          <EntryRow title="chai" meta="Food · 4:10 pm" amount="₹12" onOpen={noop} onUndo={noop} />
          <EntryRow title="salary" meta="Salary · 10:00 am" amount="+₹5,000" income onOpen={noop} />
        </ul>
      </State>
      <State name="pressed · focused · long text">
        <ul className="ui-rows">
          <li className="ui-row">
            <button type="button" className="ui-row-open" data-state="pressed">
              <span className="ui-row-title">bus</span>
              <span className="ui-row-meta">Travel · 9:10 am</span>
            </button>
            <span className="ui-row-amount">₹40</span>
          </li>
          <li className="ui-row">
            <button type="button" className="ui-row-open" data-state="focus">
              <span className="ui-row-title">lunch</span>
              <span className="ui-row-meta">Food · 1:24 pm</span>
            </button>
            <span className="ui-row-amount">₹140</span>
          </li>
          <EntryRow title="vegetables and groceries for the whole week from the market" meta="Groceries · 8:00 am" amount="₹1,20,000" onOpen={noop} />
        </ul>
      </State>
      <State name="day total loading">
        <DayTotal label="Today" spent={null} />
      </State>
      <State name="empty">
        <EmptyState title="Nothing yet today" hint="Type an amount, or tap a usual one." />
      </State>

      <h2>Undo bar</h2>
      <State name="after a delete">
        <UndoBar text="Deleted ₹12 chai" onUndo={noop} />
      </State>

      <h2>Status line</h2>
      <State name="offline">
        <Status>Offline · will back up later</Status>
      </State>
      <State name="loading">
        <Status busy>Backing up…</Status>
      </State>
      <State name="signed out">
        <Status action={<Button kind="link">Sign in</Button>}>Sign in again to back up</Status>
      </State>
      <State name="error">
        <Status tone="error">Could not save on this phone. Your text is still here.</Status>
      </State>

      <h2>Buttons</h2>
      {(['primary', 'quiet', 'danger', 'link'] as const).map((kind) => (
        <State key={kind} name={`${kind}: default · pressed · focused · disabled · loading`}>
          <div className="row">
            <Button kind={kind}>Save</Button>
            <Button kind={kind} data-state="pressed">
              Save
            </Button>
            <Button kind={kind} data-state="focus">
              Save
            </Button>
            <Button kind={kind} disabled>
              Save
            </Button>
            <Button kind={kind} loading>
              Save
            </Button>
          </div>
        </State>
      ))}

      <h2>Fields</h2>
      <State name="default · focused · error · disabled">
        <div className="pad">
          <Field label="What" defaultValue="chai" />
          <Field label="Note" defaultValue="with friends" data-state="focus" />
          <Field label="Amount" defaultValue="12.345" error="Use at most two decimal places" />
          <Field label="Book" defaultValue="Personal" disabled />
        </div>
      </State>

      <h2>Bottom sheet</h2>
      <State name="open it">
        <div className="pad">
          <Button kind="primary" block onClick={() => setSheet(true)}>
            Open the sheet
          </Button>
        </div>
      </State>
      {sheet && (
        <Sheet title="Edit entry" onClose={() => setSheet(false)}>
          <Field label="Amount" defaultValue="12" inputMode="decimal" />
          <Field label="What" defaultValue="chai" />
          <div className="ui-chips">
            {['Food', 'Travel', 'Home'].map((c) => (
              <Chip key={c} word={c} aria-pressed={category === c} onClick={() => setCategory(c)} />
            ))}
          </div>
          <div className="actions">
            <Button kind="primary" block>
              Save
            </Button>
            <Button kind="danger" block>
              Delete
            </Button>
          </div>
        </Sheet>
      )}
    </main>
  );
}

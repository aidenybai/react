// Class components and view transitions, whose first render has to be the one that the client makes.
// @mutant react-server/src/ReactFizzClassComponent.js :: nextState = assign({}, nextState, partialState); => nextState = partialState;
// @mutant react-server/src/ReactFizzViewTransitionComponent.js :: return classByType.default; => return 'none';
import {check} from '../../src/World.ts';
import {isFirst} from './Law.ts';
// Fizz first, and the priorities before the client: their modules import each other in circles.
import {h, React, Render, world} from './Fizz.ts';
import '../../.source/dom/packages/react-reconciler/src/ReactEventPriorities.js';
import * as Client from '../../.source/dom/packages/react-reconciler/src/ReactFiberViewTransitionComponent.js';
import * as Server from '../../.source/fizz-text/packages/react-server/src/ReactFizzViewTransitionComponent.js';

type Update = 'none' | 'object' | 'function' | 'props' | 'null' | 'assign' | 'force';
type Start = 'field' | 'none' | 'derived';

const Context = React.createContext('default');
const render = (element: unknown): string => {
  const stream = Render.start(element);
  world.settle();
  stream.flow();
  check(stream.ended === 'closed', 'the stream has not ended');
  return stream.output;
};

/** Updates before the first render change its state, in order. Nothing that comes later runs. */
export const stateOfTheFirstRender = (
  start: Start,
  first: Update,
  second: Update,
  third: Update,
) => {
  if (!isFirst()) return;
  const log: Array<string> = [];
  let wanted: any = start === 'none' ? null : {a: 0, b: 0};
  class Component extends React.Component {
    static contextType = Context;
    static getDerivedStateFromProps: unknown;
    state: any = start === 'none' ? undefined : {a: 0, b: 0};
    context: any;
    props: any;
    UNSAFE_componentWillMount() {
      const self = this as any;
      let direct: any = undefined;
      let queued = wanted;
      for (const update of [first, second, third]) {
        if (update === 'object') self.setState({a: 1});
        else if (update === 'function') self.setState((state: any) => ({a: (state?.a ?? 0) + 2}));
        else if (update === 'props') self.setState((_: any, {p}: any) => ({b: p}));
        else if (update === 'null') self.setState(null);
        else if (update === 'force') self.forceUpdate();
        else if (update === 'assign') this.state = direct = {a: 9, b: 9};
        if (update === 'object') queued = {...queued, a: 1};
        else if (update === 'function') queued = {...queued, a: (queued?.a ?? 0) + 2};
        else if (update === 'props') queued = {...queued, b: 7};
      }
      // An assignment is a replacement at the end, with a warning.
      wanted = direct ?? queued;
    }
    componentDidMount() {
      log.push('componentDidMount');
    }
    componentWillUnmount() {
      log.push('componentWillUnmount');
    }
    render() {
      return h('p', null, JSON.stringify([this.state, this.context, this.props.p]));
    }
  }
  if (start === 'derived') {
    Component.getDerivedStateFromProps = ({p}: any, state: any) => ({b: state.b + p});
    // `UNSAFE_componentWillMount` doesn't run next to the new API.
    wanted = {a: 0, b: 7};
  }
  const html = render(h(Context, {value: 'value'}, h(Component, {p: 7})));
  const text = JSON.stringify([wanted, 'value', 7]).replaceAll('"', '&quot;');
  check(html.includes(`<p>${text}`), 'the state of the first render');
  check(log.length === 0, 'a method for the client runs');
};

type Name = 'missing' | 'auto' | 'none' | 'class' | 'types' | 'types without default';
const toProp = (name: Name): any =>
  name === 'missing'
    ? undefined
    : name === 'types'
    ? {default: 'other', forward: 'forward'}
    : name === 'types without default'
    ? {forward: 'forward'}
    : name;

export const classOfViewTransition = (byDefault: Name, event: Name) => {
  if (!isFirst()) return;
  const server = Server.getViewTransitionClassName(toProp(byDefault), toProp(event));
  const client = Client.getViewTransitionClassName(toProp(byDefault), toProp(event));
  check((server ?? null) === (client ?? null), 'the class of a view transition');
};

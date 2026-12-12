import { render } from 'preact';
import 'katex/dist/katex.min.css';
import './styles.css';
import { App } from './app';

render(<App />, document.getElementById('app')!);

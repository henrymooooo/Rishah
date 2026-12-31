import {
  TLComponents,
  TLUiAssetUrlOverrides,
  TLUiOverrides,
  useTools,
  useIsToolSelected,
  DefaultToolbar,
  TldrawUiMenuItem,
  DefaultToolbarContent,
  DefaultDashStyle,
  DefaultMainMenu,
  EditSubmenu,
  ViewSubmenu,
  ExportFileContentSubMenu,
  ExtrasGroup,
  PreferencesGroup,
  TldrawUiMenuActionItem,
  TldrawUiMenuGroup,
} from 'tldraw';
import { shapeButtons } from './shapeButtons';
import { CustomStylePanel } from './customStylePanel';
import { IconsTool } from './IconButton';
import iconS from '../../assets/pen-tool.png';
import { pickPdf } from '../../pdf/importPdf';

// Constant-width strokes by default instead of tldraw's speed-dependent "draw" style.
DefaultDashStyle.setDefaultValue('solid');

const CustomToolbar: NonNullable<TLComponents['Toolbar']> = (props) => {
  const tools = useTools();
  const isIconsSelected = useIsToolSelected(tools['icons']);
  return (
    <DefaultToolbar {...props}>
      <TldrawUiMenuItem {...tools['icons']} isSelected={isIconsSelected} />
      <DefaultToolbarContent />
    </DefaultToolbar>
  );
};

// tldraw's default main menu, plus "Upload PDF…".
const CustomMainMenu = () => (
  <DefaultMainMenu>
    {/* @ts-expect-error tldraw types this with React 19, the app uses React 18 */}
    <TldrawUiMenuGroup id="basic">
      <EditSubmenu />
      <ViewSubmenu />
      <ExportFileContentSubMenu />
      <ExtrasGroup />
      <TldrawUiMenuActionItem actionId="insert-pdf" />
    </TldrawUiMenuGroup>
    <PreferencesGroup />
  </DefaultMainMenu>
);

export const uiOverrides: TLUiOverrides = {
  actions(editor, actions) {
    actions['insert-pdf'] = {
      id: 'insert-pdf',
      label: 'Upload PDF…',
      onSelect: () => pickPdf(editor),
    };
    return actions;
  },
  tools(editor, tools) {
    tools.icons = {
      id: 'icons',
      icon: 'toolbox-icons',
      label: 'Icons',
      onSelect: () => editor.setCurrentTool('icons'),
    };
    return tools;
  },
};

export const tldrawComponents: TLComponents = {
  ...shapeButtons,
  Toolbar: CustomToolbar,
  MainMenu: CustomMainMenu,
  StylePanel: CustomStylePanel,
};

export const customAssetUrls: TLUiAssetUrlOverrides = {
  icons: {
    'toolbox-icons': iconS,
  },
};

export const customTools = [IconsTool];

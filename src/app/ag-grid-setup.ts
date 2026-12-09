
import { themeQuartz as quartzBase } from 'ag-grid-community';

import {
  ClientSideRowModelModule,
  DateFilterModule,
  ModuleRegistry,
  NumberFilterModule,
  RowSelectionModule,
  TextFilterModule,
   
} from 'ag-grid-community';

ModuleRegistry.registerModules([
  ClientSideRowModelModule,
  TextFilterModule,
  NumberFilterModule,
  DateFilterModule,
  RowSelectionModule,
]);


export const themeQuartz = quartzBase.withParams({

  // Identidade visual
  accentColor: '#168477',

  // Superfícies
  backgroundColor: '#ffffff',
  dataBackgroundColor: '#ffffff',
  chromeBackgroundColor: '#f7f9fb',

  // Tipografia
  foregroundColor: '#344454',
  textColor: '#263746',
  subtleTextColor: '#778594',
  fontFamily: 'Inter, "Segoe UI", Arial, sans-serif',
  fontSize: 12,
  fontWeight: 400,

  // Cabeçalho
  headerBackgroundColor: '#f4f7f9',
  headerTextColor: '#46596a',
  headerFontSize: 11,
  headerFontWeight: 650,
  headerVerticalPaddingScale: 1.1,
  headerCellHoverBackgroundColor: '#edf3f5',

  // Bordas e espaçamento
  borderColor: '#e5e9ee',
  borderWidth: 1,
  borderRadius: 7,
  spacing: 8,

  // Linhas
  rowVerticalPaddingScale: 1.15,
  rowHoverColor: 'rgba(22, 132, 119, 0.06)',
  oddRowBackgroundColor: '#fbfcfd',

  // Seleção
  selectedRowBackgroundColor: 'rgba(22, 132, 119, 0.12)',

  // Contorno externo
  wrapperBorderRadius: 8,

});





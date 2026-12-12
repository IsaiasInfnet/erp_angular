
import { themeQuartz as quartzBase } from 'ag-grid-community';

import {
  ClientSideRowModelApiModule,
  ClientSideRowModelModule,
  DateFilterModule,
  ModuleRegistry,
  NumberFilterModule,
  RowApiModule,
  RowSelectionModule,
  TextFilterModule,
} from 'ag-grid-community';

ModuleRegistry.registerModules([
  ClientSideRowModelModule,
  ClientSideRowModelApiModule,
  TextFilterModule,
  NumberFilterModule,
  DateFilterModule,
  RowApiModule,
  RowSelectionModule,
]);


export const themeQuartz = quartzBase.withParams({

  accentColor: '#168477',

  backgroundColor: '#ffffff',
  dataBackgroundColor: '#ffffff',
  chromeBackgroundColor: '#f7f9fb',

  foregroundColor: '#344454',
  textColor: '#263746',
  subtleTextColor: '#778594',
  fontFamily: 'Inter, "Segoe UI", Arial, sans-serif',
  fontSize: 12,
  fontWeight: 400,

  headerBackgroundColor: '#f4f7f9',
  headerTextColor: '#46596a',
  headerFontSize: 11,
  headerFontWeight: 650,
  headerVerticalPaddingScale: 1.1,
  headerCellHoverBackgroundColor: '#edf3f5',

  borderColor: '#e5e9ee',
  borderWidth: 1,
  borderRadius: 7,
  spacing: 8,

  rowVerticalPaddingScale: 1.15,
  rowHoverColor: 'rgba(22, 132, 119, 0.06)',
  oddRowBackgroundColor: '#fbfcfd',

  selectedRowBackgroundColor: 'rgba(22, 132, 119, 0.12)',

  wrapperBorderRadius: 8,

});





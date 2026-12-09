import type { ColDef, ICellRendererParams } from 'ag-grid-community';

export function gridRowActions<T>(
  entityName: string,
  onEdit: (row: T) => void,
  onDelete: (row: T) => void,
  onView?: (row: T) => void,
): ColDef<T> {
  return {
    headerName: 'Ações',
    width: 110,
    minWidth: 110,
    maxWidth: 110,
    flex: 0,
    sortable: false,
    filter: false,
    resizable: false,
    cellRenderer: (params: ICellRendererParams<T>) => {
      const actions = document.createElement('div');
      actions.className = 'grid-row-actions';

      const editButton = document.createElement('button');
      editButton.type = 'button';
      editButton.className = 'grid-row-action grid-row-action-edit';
      editButton.setAttribute('aria-label', `Editar ${entityName}`);
      editButton.title = `Editar ${entityName}`;
      editButton.innerHTML =
        '<svg aria-hidden="true" viewBox="0 0 24 24" focusable="false">' +
        '<path d="M4 16.5V20h3.5L18.8 8.7l-3.5-3.5L4 16.5Zm17.7-10.2a.9.9 0 0 0 0-1.3l-2.2-2.2a.9.9 0 0 0-1.3 0l-1.7 1.7L20 7.9l1.7-1.6Z"/>' +
        '</svg>';

      const viewButton = onView ? document.createElement('button') : null;
      if (viewButton) {
        viewButton.type = 'button';
        viewButton.className = 'grid-row-action grid-row-action-view';
        viewButton.setAttribute('aria-label', `Abrir ficha de ${entityName}`);
        viewButton.title = `Abrir ficha de ${entityName}`;
        viewButton.innerHTML =
          '<svg aria-hidden="true" viewBox="0 0 24 24" focusable="false">' +
          '<path d="M10.5 4a6.5 6.5 0 1 0 3.97 11.65l4.44 4.44 1.41-1.41-4.44-4.44A6.5 6.5 0 0 0 10.5 4Zm0 2a4.5 4.5 0 1 1 0 9 4.5 4.5 0 0 1 0-9Z"/>' +
          '</svg>';
      }

      const deleteButton = document.createElement('button');
      deleteButton.type = 'button';
      deleteButton.className = 'grid-row-action grid-row-action-delete';
      deleteButton.setAttribute('aria-label', `Excluir ${entityName}`);
      deleteButton.title = `Excluir ${entityName}`;
      deleteButton.innerHTML =
        '<svg aria-hidden="true" viewBox="0 0 24 24" focusable="false">' +
        '<path d="m6.4 5 5.6 5.6L17.6 5 19 6.4 13.4 12l5.6 5.6-1.4 1.4-5.6-5.6L6.4 19 5 17.6 10.6 12 5 6.4 6.4 5Z"/>' +
        '</svg>';

      const row = params.data;
      if (row) {
        editButton.addEventListener('click', (event) => {
          event.stopPropagation();
          onEdit(row);
        });
        viewButton?.addEventListener('click', (event) => {
          event.stopPropagation();
          onView?.(row);
        });
        deleteButton.addEventListener('click', (event) => {
          event.stopPropagation();
          onDelete(row);
        });
      } else {
        editButton.disabled = true;
        if (viewButton) {
          viewButton.disabled = true;
        }
        deleteButton.disabled = true;
      }

      actions.append(editButton);
      if (viewButton) {
        actions.append(viewButton);
      }
      actions.append(deleteButton);
      return actions;
    },
  };
}

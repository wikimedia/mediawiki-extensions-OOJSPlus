( function ( mw, $ ) {
	/**
	 * Column definition:
	 * dataKey : {
	 * headerText: "Column header text",
	 * type: "text" | "number" | "boolean" | "url" | "user" | "date" | "icon" | "action",
	 * align: "left" | "center" | "right",
	 * // Optional properties:
	 * sticky: true | false, // Only on first column
	 * width: {number},
	 * // If you want to display a different value than the one in the data model, you can specify the "display" property
	 * display: {string},
	 * html: true | false, // Only for type "text", if true, the value is treated as HTML
	 * valueParser: function ( value, row ) {
	 * //return {string} | {OO.ui.Widget} | {OO.ui.HtmlSnippet}
	 * },
	 * ariaLabel: {string} | function ( value, row ) { // Only for type "icon"
	 * },
	 * title: {string} | function ( value, row ) { // Only for type "icon"
	 * },
	 * urlProperty: {string}, // Only for type "url", data key that holds the URL
	 * onlyShowTrue: true | false, // Only for type "boolean", if true, only show true values, show nothing for false
	 * hidden: true|false, // Hide by default. Default to `false`
	 * exportValue: function ( value, row ) {
	 * // Plain-text value used when exporting. Defaults to the plain text of the displayed value
	 * //return {string} | {Array} | {OO.ui.Widget} | {OO.ui.HtmlSnippet}
	 * },
	 *
	 * }
	 *
	 * @param {Object} cfg
	 */
	OOJSPlus.ui.data.column.Column = function ( cfg ) {
		OOJSPlus.ui.data.column.Column.parent.call( this, cfg );

		this.align = cfg.align || 'left';
		this.id = cfg.id;
		this.type = cfg.type;
		this.sticky = cfg.sticky || false;
		this.hidden = cfg.hidden || false;
		this.maxLabelLength = cfg.maxLabelLength || false;
		this.resizable = cfg.resizable || false;
		this.hasHeader = false;

		this.headerText = cfg.headerText || '';
		this.invisibleLabel = cfg.invisibleLabel || false;
		this.width = cfg.width || false;
		this.maxWidth = cfg.maxWidth || false;
		this.minWidth = cfg.minWidth || false;

		this.valueParser = cfg.valueParser || null;
		this.display = cfg.display || null;
		this.exportValue = cfg.exportValue || null;

		if ( this.sticky && !this.width ) {
			throw new Error( 'Sticky columns must have a width set' );
		}

		this.$element.addClass( 'oojsplus-data-gridWidget-column' );
	};

	OO.inheritClass( OOJSPlus.ui.data.column.Column, OO.ui.Widget );

	OOJSPlus.ui.data.column.Column.prototype.bindToGrid = function ( grid ) {
		this.grid = grid;
	};

	OOJSPlus.ui.data.column.Column.prototype.getHeader = function ( data ) { // eslint-disable-line no-unused-vars
		this.hasHeader = true;
		const $cell = $( '<th>' ).addClass( 'oojsplus-data-gridWidget-cell oojsplus-data-gridWidget-column-header' );
		this.setWidth( $cell );
		if ( this.sticky ) {
			$cell.addClass( 'sticky-col' );
		}

		this.headerButton = new OO.ui.LabelWidget( {
			label: this.headerText,
			invisibleLabel: this.invisibleLabel,
			classes: [ 'header-button' ]
		} );
		$cell.append( this.headerButton.$element );

		if ( this.resizable ) {
			const grid = this.grid;
			const columnId = this.id;
			const resizeCfg = {
				handles: 'e',
				helper: 'grid-col-resizable-helper',
				stop: function ( e, ui ) {
					// After resizing, set also the min-width of the cell
					// That is the only way to make the table overflow (and therefore set the correct width)
					$( this ).css( 'min-width', ui.size.width );
					grid && grid.emit( 'stateChange', { size: { [ columnId ]: ui.size.width } } ); // eslint-disable-line no-unused-expressions
				}
			};
			if ( this.minWidth ) {
				resizeCfg.minWidth = this.minWidth;
			}
			if ( this.maxWidth ) {
				resizeCfg.maxWidth = this.maxWidth;
			}
			$cell.resizable( resizeCfg );
		}
		return $cell;
	};

	OOJSPlus.ui.data.column.Column.prototype.renderCell = function ( value, row ) {
		const $cell = $( '<td>' ).addClass( 'oojsplus-data-gridWidget-cell' );
		$cell.attr( 'data-column', this.id );
		if ( this.align !== 'left' ) {
			$cell.css( { 'text-align': this.align } );
		}
		$cell.css( 'margin-right', '10px' );
		$cell.append( this.getCellContent( value, row ) );

		if ( this.sticky ) {
			$cell.addClass( 'sticky-col' );
		}

		if ( !this.hasHeader ) {
			this.setWidth( $cell );
		}
		return $cell;
	};

	OOJSPlus.ui.data.column.Column.prototype.getCellContent = function ( value, row ) {
		value = this.getDisplayText( value, row );
		if ( value instanceof OO.ui.Element ) {
			return value.$element;
		} else if ( value instanceof OO.ui.HtmlSnippet ) {
			return value.toString() || '';
		}

		if ( value === null ) {
			// Do not render null cells
			return;
		}
		if ( Array.isArray( value ) ) {
			const multiViewControl = this.getMultiViewControls( value, row );
			if ( multiViewControl instanceof OO.ui.Element ) {
				return multiViewControl.$element;
			}
			return multiViewControl;
		}
		return this.getViewControls( value, row ).$element;
	};

	OOJSPlus.ui.data.column.Column.prototype.getViewControls = function ( value, row ) { // eslint-disable-line no-unused-vars
		return new OOJSPlus.ui.widget.ExpandableLabelWidget( { label: value || '', maxLength: this.maxLabelLength } );
	};

	OOJSPlus.ui.data.column.Column.prototype.getMultiViewControls = function ( value, row ) {
		const $cnt = $( '<span>' );
		for ( let i = 0; i < value.length; i++ ) {
			$cnt.append( this.getViewControls( value[ i ], row ).$element.addClass( 'multi-view-control' ) );
		}
		return $cnt;
	};

	OOJSPlus.ui.data.column.Column.prototype.getDisplayText = function ( value, row ) {
		row = row || {};
		if ( this.display && row.hasOwnProperty( this.display ) ) {
			value = row[ this.display ];
		}

		if ( typeof this.valueParser === 'function' ) {
			return this.valueParser.call( this, value, row, this.id ); // eslint-disable-line no-useless-call
		}
		return value;
	};

	/**
	 * @return {boolean}
	 */
	OOJSPlus.ui.data.column.Column.prototype.isExportable = function () {
		return true;
	};

	/**
	 * Get plain-text value of the cell, to be used in exports
	 *
	 * @param {any} value
	 * @param {Object} row
	 * @return {string}
	 */
	OOJSPlus.ui.data.column.Column.prototype.getExportValue = function ( value, row ) {
		row = row || {};
		if ( typeof this.exportValue === 'function' ) {
			return this.toPlainText( this.exportValue.call( this, value, row, this.id ) ); // eslint-disable-line no-useless-call
		}
		return this.toPlainText( this.getDisplayText( value, row ) );
	};

	/**
	 * @param {any} value
	 * @return {string}
	 */
	OOJSPlus.ui.data.column.Column.prototype.toPlainText = function ( value ) {
		if ( value === null || value === undefined ) {
			return '';
		}
		if ( Array.isArray( value ) ) {
			return value.map( ( item ) => this.toPlainText( item ) )
				.filter( ( item ) => item !== '' )
				.join( ', ' );
		}
		if ( value instanceof OO.ui.HtmlSnippet ) {
			value = value.toString();
			if ( typeof value === 'string' ) {
				return this.htmlToPlainText( value );
			}
		}
		if ( value instanceof OO.ui.Element ) {
			value = value.$element;
		}
		if ( value instanceof $ || value instanceof HTMLElement ) {
			return this.elementToPlainText( $( value ) );
		}
		return String( value ).trim();
	};

	/**
	 * @param {string} html
	 * @return {string}
	 */
	OOJSPlus.ui.data.column.Column.prototype.htmlToPlainText = function ( html ) {
		// DOMParser does not execute scripts or load resources
		const doc = new DOMParser().parseFromString( html, 'text/html' );
		return this.elementToPlainText( $( doc.body ) );
	};

	/**
	 * @param {jQuery} $element
	 * @return {string}
	 */
	OOJSPlus.ui.data.column.Column.prototype.elementToPlainText = function ( $element ) {
		const $items = $element.find( 'li' );
		if ( $items.length > 0 ) {
			return $items.map( ( i, item ) => $( item ).text().trim() ).get()
				.filter( ( item ) => item !== '' )
				.join( ', ' );
		}
		return $element.text().trim();
	};

	OOJSPlus.ui.data.column.Column.prototype.setFilter = function ( value ) {
		if ( value instanceof OOJSPlus.ui.data.filter.Filter ) {
			this.filter = value;
			this.filter.setName( this.headerText );
			this.filter.connect( this, {
				change: 'onFilterChange'
			} );
			return;
		}
		if ( this.filter instanceof OOJSPlus.ui.data.filter.Filter ) {
			if ( !value.hasOwnProperty( 'type' ) || value.type !== this.filter.getType() ) {
				return;
			}
			this.filter.setName( this.headerText );
			this.filter.setValue( value );
		}
	};

	OOJSPlus.ui.data.column.Column.prototype.getType = function () {
		return this.type;
	};

	OOJSPlus.ui.data.column.Column.prototype.setWidth = function ( $item ) {
		if ( this.width ) {
			$item.css( 'width', this.width + 'px' );
			$item.css( 'min-width', this.width + 'px' );
		}
		if ( this.minWidth ) {
			$item.css( 'min-width', this.minWidth + 'px' );
		}
		if ( this.maxWidth ) {
			$item.css( 'max-width', this.maxWidth + 'px' );
		}
	};

	OOJSPlus.ui.data.column.Column.prototype.canChangeVisibility = function () {
		return !this.sticky;
	};

	OOJSPlus.ui.data.column.Column.prototype.getVisibility = function () {
		return this.canChangeVisibility() ? ( this.hidden ? 'hidden' : 'visible' ) : 'visible';
	};
}( mediaWiki, jQuery ) );

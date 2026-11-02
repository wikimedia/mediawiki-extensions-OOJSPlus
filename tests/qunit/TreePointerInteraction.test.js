/* global QUnit */
( function () {
	QUnit.module( 'OOJSPlus tree pointer interaction', {
		afterEach: function () {
			if ( this.tree ) {
				this.tree.disposePointerInteraction();
				document.elementFromPoint = this.tree.originalElementFromPoint;
			}
		}
	} );

	function createTree( assert, callbacks = {} ) {
		const events = [];
		const tree = new OOJSPlus.ui.data.Tree( {
			fixed: true,
			data: [
				{ name: 'source', label: 'Source' },
				{ name: 'target', label: 'Target' }
			],
			pointerInteraction: Object.assign( {
				handleSelector: '.drag-handle',
				canStart: () => true,
				getIntent: () => ( { parent: null, before: 'target' } ),
				onStart: ( source ) => events.push( [ 'start', source ] ),
				onTargetChange: ( target, zone ) => events.push( [ 'target', target, zone ] ),
				onHover: ( target, zone ) => events.push( [ 'hover', target, zone ] ),
				onDrop: ( source, intent ) => events.push( [ 'drop', source, intent ] ),
				onEnd: ( reason ) => events.push( [ 'end', reason ] ),
				onScrollBoundary: () => false
			}, callbacks )
		} );
		$( '#qunit-fixture' ).append( tree.$element );
		tree.getNodes().forEach( ( item ) => item.$element.attr( 'role', 'treeitem' ) );
		tree.getItem( 'source' ).$wrapper.append( $( '<span>' ).addClass( 'drag-handle' ) );
		tree.$element[ 0 ].setPointerCapture = ( id ) => {
			tree.captured = id;
		};
		tree.$element[ 0 ].hasPointerCapture = ( id ) => tree.captured === id;
		tree.$element[ 0 ].releasePointerCapture = () => {
			tree.captured = null;
		};
		const originalElementFromPoint = document.elementFromPoint;
		document.elementFromPoint = () => tree.getItem( 'target' ).$element[ 0 ];
		tree.originalElementFromPoint = originalElementFromPoint;
		tree.events = events;
		assert.ok( tree.$element[ 0 ].isConnected, 'Tree is attached for pointer capture' );
		return tree;
	}

	function dispatchPointer( target, type, id, x, y ) {
		const event = new Event( type, { bubbles: true, cancelable: true } );
		for ( const [ key, value ] of Object.entries( {
			pointerId: id, isPrimary: id === 1, pointerType: 'touch',
			button: 0, clientX: x, clientY: y
		} ) ) {
			Object.defineProperty( event, key, { value } );
		}
		target.dispatchEvent( event );
	}

	QUnit.test( 'rejects pointer interaction on a sortable non-fixed tree', ( assert ) => {
		assert.throws(
			() => new OOJSPlus.ui.data.Tree( { pointerInteraction: {} } ),
			/Pointer interaction requires a fixed tree/
		);
	} );

	QUnit.test( 'keeps one captured tree controller through a data replacement and drops once', function ( assert ) {
		const tree = createTree( assert );
		this.tree = tree;
		const root = tree.$element[ 0 ];
		const originalRoot = root;
		tree.getItem( 'target' ).$element[ 0 ].getBoundingClientRect = () => ( {
			top: 0, bottom: 100, left: 0, right: 100, width: 100, height: 100
		} );
		dispatchPointer( root.querySelector( '.drag-handle' ), 'pointerdown', 1, 10, 50 );
		dispatchPointer( root, 'pointermove', 1, 10, 56 );
		assert.true( tree.pointerInteraction.isActive(), 'Threshold starts the pointer session' );
		assert.strictEqual( tree.captured, 1 );

		tree.setData( [
			{ name: 'source', label: 'Source updated' },
			{ name: 'target', label: 'Target updated' }
		] );
		tree.getNodes().forEach( ( item ) => item.$element.attr( 'role', 'treeitem' ) );
		tree.getItem( 'target' ).$element[ 0 ].getBoundingClientRect = () => ( {
			top: 0, bottom: 100, left: 0, right: 100, width: 100, height: 100
		} );
		assert.strictEqual( tree.$element[ 0 ], originalRoot, 'Tree root remains the capture target' );
		assert.true( tree.pointerInteraction.isActive(), 'Coherent data replacement does not cancel the drag' );
		dispatchPointer( root, 'pointerup', 1, 10, 50 );
		assert.strictEqual( tree.events.filter( ( event ) => event[ 0 ] === 'drop' ).length, 1 );
		assert.deepEqual( tree.events.find( ( event ) => event[ 0 ] === 'drop' ),
			[ 'drop', 'source', { parent: null, before: 'target' } ] );
		assert.false( tree.pointerInteraction.isActive(), 'Pointer session ends before the callback returns' );
	} );

	QUnit.test( 'cancels without a drop on second contact, Escape, and pointercancel', function ( assert ) {
		const tree = createTree( assert );
		this.tree = tree;
		const root = tree.$element[ 0 ];
		const handle = root.querySelector( '.drag-handle' );
		const endReasons = () => tree.events.filter( ( event ) => event[ 0 ] === 'end' )
			.map( ( event ) => event[ 1 ] );
		dispatchPointer( handle, 'pointerdown', 1, 10, 50 );
		dispatchPointer( document.body, 'pointerdown', 2, 20, 50 );
		assert.deepEqual( endReasons(), [ 'second-pointer' ] );

		dispatchPointer( handle, 'pointerdown', 1, 10, 50 );
		document.dispatchEvent( new KeyboardEvent( 'keydown', { key: 'Escape' } ) );
		assert.deepEqual( endReasons(), [ 'second-pointer', 'escape' ] );

		dispatchPointer( handle, 'pointerdown', 1, 10, 50 );
		dispatchPointer( root, 'pointercancel', 1, 10, 50 );
		assert.deepEqual( endReasons(), [ 'second-pointer', 'escape', 'pointercancel' ] );
		assert.strictEqual( tree.events.filter( ( event ) => event[ 0 ] === 'drop' ).length, 0 );
	} );

	QUnit.test( 'autoscroll checks stationary pointer coordinates at a scroll boundary', async function ( assert ) {
		const scroll = document.createElement( 'div' );
		const boundaries = [];
		scroll.getBoundingClientRect = () => ( {
			top: 0, bottom: 100, left: 0, right: 100, width: 100, height: 100
		} );
		Object.defineProperties( scroll, {
			clientHeight: { value: 100 },
			scrollHeight: { value: 100 }
		} );
		$( '#qunit-fixture' ).append( scroll );
		const tree = createTree( assert, {
			getScrollContainer: () => scroll,
			onScrollBoundary: ( direction ) => {
				boundaries.push( direction );
				return false;
			}
		} );
		this.tree = tree;
		const handle = tree.$element[ 0 ].querySelector( '.drag-handle' );
		dispatchPointer( handle, 'pointerdown', 1, 10, 90 );
		dispatchPointer( tree.$element[ 0 ], 'pointermove', 1, 10, 99 );
		await new Promise( ( resolve ) => {
			setTimeout( () => {
				resolve();
			}, 150 );
		} );
		assert.ok( boundaries.includes( 1 ), 'A stationary edge pointer requests the next logical window' );
		dispatchPointer( tree.$element[ 0 ], 'pointercancel', 1, 10, 99 );
	} );
}() );

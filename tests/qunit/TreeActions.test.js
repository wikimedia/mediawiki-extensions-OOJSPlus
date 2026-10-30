/* global QUnit */
( function () {
	QUnit.module( 'OOJSPlus tree item actions' );

	QUnit.test( 'base and navigation trees share optional action rendering and refresh', ( assert ) => {
		const action = {
			getName: () => 'example',
			createButton: ( item ) => new OO.ui.ButtonWidget( { label: item.getName() } )
		};
		const trees = [
			new OOJSPlus.ui.data.Tree( {
				fixed: true, data: [ { name: 'node', label: 'Base' } ]
			} ),
			new OOJSPlus.ui.data.NavigationTree( {
				data: [ { id: 'node', title: 'Node', prefixed: 'Node',
					url: '/wiki/Node', leaf: true, exists: true, children: [] } ]
			} )
		];
		for ( const tree of trees ) {
			$( '#qunit-fixture' ).append( tree.$element );
			assert.strictEqual( tree.$element.find( '.oojsplus-data-tree-item-actions' ).length, 0,
				'Empty by default' );
			tree.addItemAction( action );
			assert.strictEqual( tree.$element.find( '.oojsplus-data-tree-item-actions' ).length, 1 );
			tree.refreshItemActions();
			assert.strictEqual( tree.$element.find( '.oojsplus-data-tree-item-actions' ).length, 1,
				'Refresh replaces, not duplicates' );
			tree.removeItemAction( 'example' );
			assert.strictEqual( tree.$element.find( '.oojsplus-data-tree-item-actions' ).length, 0 );
			tree.setItemActions( [ action ] );
			assert.strictEqual( tree.$element.find( '.oojsplus-data-tree-item-actions [role=button]' ).length, 1 );
		}
		const initial = new OOJSPlus.ui.data.Tree( {
			fixed: true, itemActions: [ action ], data: [ { name: 'initial', label: 'Initial' } ]
		} );
		assert.strictEqual( initial.$element.find( '.oojsplus-data-tree-item-actions [role=button]' ).length, 1,
			'Actions render on the first base-tree construction' );
	} );
}() );

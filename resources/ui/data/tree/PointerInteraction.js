( function () {
	OOJSPlus.ui.data.tree.PointerInteraction = function ( tree, cfg ) {
		this.tree = tree;
		this.root = tree.$element[ 0 ];
		this.cfg = cfg;
		this.active = null;
		this.animationFrame = null;
		this.hoverTimer = null;
		this.boundaryTimer = null;
		this.boundaryDirection = 0;
		this.scrollContainer = null;
		this.onPointerDown = this.onPointerDown.bind( this );
		this.onPointerMove = this.onPointerMove.bind( this );
		this.onPointerUp = this.onPointerUp.bind( this );
		this.onPointerCancel = this.onPointerCancel.bind( this );
		this.onLostPointerCapture = this.onLostPointerCapture.bind( this );
		this.onSecondPointer = this.onSecondPointer.bind( this );
		this.onKeyDown = this.onKeyDown.bind( this );
		this.onVisibilityChange = this.onVisibilityChange.bind( this );
		this.onInterrupt = this.onInterrupt.bind( this );
		this.autoscroll = this.autoscroll.bind( this );
		this.root.addEventListener( 'pointerdown', this.onPointerDown );
		this.root.addEventListener( 'pointermove', this.onPointerMove );
		this.root.addEventListener( 'pointerup', this.onPointerUp );
		this.root.addEventListener( 'pointercancel', this.onPointerCancel );
		this.root.addEventListener( 'lostpointercapture', this.onLostPointerCapture );
	};

	OOJSPlus.ui.data.tree.PointerInteraction.prototype.isActive = function () {
		return !!this.active;
	};

	OOJSPlus.ui.data.tree.PointerInteraction.prototype.onPointerDown = function ( event ) {
		if ( this.active ) {
			if ( event.pointerId !== this.active.pointerId ) {
				this.cancel( 'second-pointer' );
			}
			return;
		}
		if ( event.button !== 0 || event.isPrimary === false ) {
			return;
		}
		const handle = event.target.closest( this.cfg.handleSelector );
		if ( !handle || !this.root.contains( handle ) ) {
			return;
		}
		const row = handle.closest( '[data-name]' );
		if ( !row || !this.cfg.canStart( row.dataset.name ) ) {
			return;
		}
		this.active = {
			pointerId: event.pointerId,
			source: row.dataset.name,
			x: event.clientX,
			y: event.clientY,
			startX: event.clientX,
			startY: event.clientY,
			dragging: false,
			target: null,
			zone: null,
			intent: null
		};
		this.root.setPointerCapture( event.pointerId );
		document.addEventListener( 'pointerdown', this.onSecondPointer, true );
		document.addEventListener( 'keydown', this.onKeyDown, true );
		document.addEventListener( 'visibilitychange', this.onVisibilityChange );
		window.addEventListener( 'blur', this.onInterrupt );
		window.addEventListener( 'pagehide', this.onInterrupt );
		this.cfg.onStart( this.active.source );
	};

	OOJSPlus.ui.data.tree.PointerInteraction.prototype.onPointerMove = function ( event ) {
		if ( !this.active || event.pointerId !== this.active.pointerId ) {
			return;
		}
		this.active.x = event.clientX;
		this.active.y = event.clientY;
		if ( !this.active.dragging &&
			Math.hypot( event.clientX - this.active.startX, event.clientY - this.active.startY ) < 5 ) {
			return;
		}
		if ( !this.active.dragging ) {
			this.active.dragging = true;
			this.root.classList.add( 'oojsplus-data-tree-pointer-dragging' );
			this.scrollContainer = this.findScrollContainer();
			this.animationFrame = requestAnimationFrame( this.autoscroll );
		}
		if ( event.cancelable ) {
			event.preventDefault();
		}
		this.updateTarget();
	};

	OOJSPlus.ui.data.tree.PointerInteraction.prototype.updateTarget = function () {
		if ( !this.active || !this.active.dragging ) {
			return;
		}
		const element = document.elementFromPoint( this.active.x, this.active.y );
		const row = element && element.closest( '[role="treeitem"]' );
		if ( !row || !this.root.contains( row ) ) {
			const hadTarget = this.active.target !== null;
			this.clearTarget();
			if ( hadTarget ) {
				this.cfg.onTargetChange( null, null );
			}
			return;
		}
		const box = row.getBoundingClientRect();
		if ( !box.height ) {
			const hadTarget = this.active.target !== null;
			this.clearTarget();
			if ( hadTarget ) {
				this.cfg.onTargetChange( null, null );
			}
			return;
		}
		const ratio = ( this.active.y - box.top ) / box.height;
		const zone = ratio < 0.25 ? 'before' : ratio > 0.75 ? 'after' : 'inside';
		const target = row.dataset.name;
		if ( target !== this.active.target || zone !== this.active.zone ) {
			this.clearTarget();
			this.active.target = target;
			this.active.zone = zone;
			this.cfg.onTargetChange( target, zone );
			this.scheduleHover( target, zone );
		}
		const intent = this.cfg.getIntent( this.active.source, target, zone );
		this.active.intent = intent;
		const wrapper = row.firstElementChild;
		wrapper.classList.add( 'oojsplus-data-tree-pointer-hover' );
		if ( intent ) {
			// eslint-disable-next-line mediawiki/class-doc
			wrapper.classList.add( 'oojsplus-data-tree-pointer-drop-' + zone );
		}
	};

	OOJSPlus.ui.data.tree.PointerInteraction.prototype.scheduleHover = function ( target, zone ) {
		clearTimeout( this.hoverTimer );
		this.hoverTimer = null;
		if ( target === this.active.source ) {
			return;
		}
		this.hoverTimer = setTimeout( () => {
			this.hoverTimer = null;
			if ( this.active && this.active.dragging &&
				this.active.target === target && this.active.zone === zone ) {
				this.cfg.onHover( this.active.source, target, zone );
			}
		}, this.cfg.hoverDelay || 600 );
	};

	OOJSPlus.ui.data.tree.PointerInteraction.prototype.clearTarget = function () {
		clearTimeout( this.hoverTimer );
		this.hoverTimer = null;
		Array.prototype.forEach.call( this.root.querySelectorAll(
			'.oojsplus-data-tree-pointer-hover, [class*="oojsplus-data-tree-pointer-drop-"]'
		), ( element ) => element.classList.remove(
			'oojsplus-data-tree-pointer-hover',
			'oojsplus-data-tree-pointer-drop-before',
			'oojsplus-data-tree-pointer-drop-inside',
			'oojsplus-data-tree-pointer-drop-after'
		) );
		if ( this.active ) {
			this.active.target = null;
			this.active.zone = null;
			this.active.intent = null;
		}
	};

	OOJSPlus.ui.data.tree.PointerInteraction.prototype.onPointerUp = function ( event ) {
		if ( !this.active || event.pointerId !== this.active.pointerId ) {
			return;
		}
		this.active.x = event.clientX;
		this.active.y = event.clientY;
		this.updateTarget();
		const active = this.active;
		const intent = active.dragging ? active.intent : null;
		this.finish( 'pointerup', true );
		if ( intent ) {
			this.cfg.onDrop( active.source, intent );
		}
	};

	OOJSPlus.ui.data.tree.PointerInteraction.prototype.onPointerCancel = function ( event ) {
		if ( this.active && event.pointerId === this.active.pointerId ) {
			this.cancel( 'pointercancel' );
		}
	};

	OOJSPlus.ui.data.tree.PointerInteraction.prototype.onLostPointerCapture = function ( event ) {
		if ( this.active && event.pointerId === this.active.pointerId ) {
			this.cancel( 'lostpointercapture' );
		}
	};

	OOJSPlus.ui.data.tree.PointerInteraction.prototype.onSecondPointer = function ( event ) {
		if ( this.active && event.pointerId !== this.active.pointerId ) {
			this.cancel( 'second-pointer' );
		}
	};

	OOJSPlus.ui.data.tree.PointerInteraction.prototype.onKeyDown = function ( event ) {
		if ( event.key === 'Escape' ) {
			this.cancel( 'escape' );
		}
	};

	OOJSPlus.ui.data.tree.PointerInteraction.prototype.onVisibilityChange = function () {
		if ( document.hidden ) {
			this.cancel( 'hidden' );
		}
	};

	OOJSPlus.ui.data.tree.PointerInteraction.prototype.onInterrupt = function () {
		this.cancel( 'interrupted' );
	};

	OOJSPlus.ui.data.tree.PointerInteraction.prototype.cancel = function ( reason ) {
		this.finish( reason, false );
	};

	OOJSPlus.ui.data.tree.PointerInteraction.prototype.finish = function ( reason, pointerUp ) {
		if ( !this.active ) {
			return;
		}
		const pointerId = this.active.pointerId;
		this.active = null;
		this.clearTarget();
		this.root.classList.remove( 'oojsplus-data-tree-pointer-dragging' );
		if ( this.animationFrame !== null ) {
			cancelAnimationFrame( this.animationFrame );
			this.animationFrame = null;
		}
		clearTimeout( this.boundaryTimer );
		this.boundaryTimer = null;
		this.boundaryDirection = 0;
		document.removeEventListener( 'pointerdown', this.onSecondPointer, true );
		document.removeEventListener( 'keydown', this.onKeyDown, true );
		document.removeEventListener( 'visibilitychange', this.onVisibilityChange );
		window.removeEventListener( 'blur', this.onInterrupt );
		window.removeEventListener( 'pagehide', this.onInterrupt );
		if ( !pointerUp && this.root.hasPointerCapture( pointerId ) ) {
			this.root.releasePointerCapture( pointerId );
		}
		this.cfg.onEnd( reason );
	};

	OOJSPlus.ui.data.tree.PointerInteraction.prototype.refresh = function () {
		this.updateTarget();
	};

	OOJSPlus.ui.data.tree.PointerInteraction.prototype.findScrollContainer = function () {
		if ( this.cfg.getScrollContainer ) {
			return this.cfg.getScrollContainer();
		}
		let element = this.root.parentElement;
		while ( element && element !== document.body ) {
			const overflow = window.getComputedStyle( element ).overflowY;
			if ( ( overflow === 'auto' || overflow === 'scroll' ) &&
				element.scrollHeight > element.clientHeight ) {
				return element;
			}
			element = element.parentElement;
		}
		return window;
	};

	OOJSPlus.ui.data.tree.PointerInteraction.prototype.autoscroll = function () {
		this.animationFrame = null;
		if ( !this.active || !this.active.dragging ) {
			return;
		}
		const container = this.scrollContainer;
		const bounds = container === window ?
			{ top: 0, bottom: window.innerHeight } : container.getBoundingClientRect();
		const edge = 40;
		let direction = 0;
		if ( this.active.y < bounds.top + edge ) {
			direction = -1;
		} else if ( this.active.y > bounds.bottom - edge ) {
			direction = 1;
		}
		let moved = false;
		if ( direction ) {
			const distance = direction < 0 ?
				bounds.top + edge - this.active.y : this.active.y - bounds.bottom + edge;
			const amount = direction * Math.min( 14, Math.max( 2, Math.ceil( distance / 3 ) ) );
			if ( container === window ) {
				const before = window.scrollY;
				window.scrollBy( 0, amount );
				moved = window.scrollY !== before;
			} else {
				const before = container.scrollTop;
				container.scrollTop += amount;
				moved = container.scrollTop !== before;
			}
		}
		if ( moved ) {
			this.clearBoundaryTimer();
			this.updateTarget();
		} else if ( direction ) {
			this.scheduleBoundaryAdvance( direction );
		} else {
			this.clearBoundaryTimer();
		}
		this.animationFrame = requestAnimationFrame( this.autoscroll );
	};

	OOJSPlus.ui.data.tree.PointerInteraction.prototype.scheduleBoundaryAdvance = function ( direction ) {
		if ( this.boundaryDirection === direction && this.boundaryTimer !== null ) {
			return;
		}
		this.clearBoundaryTimer();
		this.boundaryDirection = direction;
		this.boundaryTimer = setTimeout( () => {
			this.boundaryTimer = null;
			if ( this.active && this.active.dragging &&
				this.cfg.onScrollBoundary( direction ) ) {
				this.updateTarget();
			}
		}, 120 );
	};

	OOJSPlus.ui.data.tree.PointerInteraction.prototype.clearBoundaryTimer = function () {
		clearTimeout( this.boundaryTimer );
		this.boundaryTimer = null;
		this.boundaryDirection = 0;
	};

	OOJSPlus.ui.data.tree.PointerInteraction.prototype.dispose = function () {
		this.cancel( 'dispose' );
		this.root.removeEventListener( 'pointerdown', this.onPointerDown );
		this.root.removeEventListener( 'pointermove', this.onPointerMove );
		this.root.removeEventListener( 'pointerup', this.onPointerUp );
		this.root.removeEventListener( 'pointercancel', this.onPointerCancel );
		this.root.removeEventListener( 'lostpointercapture', this.onLostPointerCapture );
	};
}() );
